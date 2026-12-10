#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SQL_FILE="$ROOT/dist/drizzle/0000_late_skreet.sql"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-relay}"
DB_NAME="${DB_NAME:-relay_write}"

if [ -z "${DB_PASSWORD:-}" ]; then
  read -r -s -p "MySQL password for ${DB_USER}: " DB_PASSWORD
  echo
fi

command -v mysql >/dev/null 2>&1 || { echo "缺少 mysql 客户端，请先安装 mysql-client" >&2; exit 1; }
[ -f "$SQL_FILE" ] || { echo "找不到 SQL 文件：$SQL_FILE" >&2; exit 1; }

export MYSQL_PWD="$DB_PASSWORD"

DB_ARGS=(-h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER")

mysql "${DB_ARGS[@]}" -e "USE \`$DB_NAME\`" || {
  echo "无法访问数据库 $DB_NAME，请确认数据库和用户已在宝塔创建。" >&2
  exit 1
}

EXISTS="$(mysql -N -B "${DB_ARGS[@]}" -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME' AND table_name='users'")"

if [ "$EXISTS" != "0" ]; then
  echo "users 表已存在，跳过导入。"
  exit 0
fi

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
sed '/--> statement-breakpoint/d' "$SQL_FILE" > "$TMP"

mysql "${DB_ARGS[@]}" "$DB_NAME" < "$TMP"

echo "数据库导入完成："
mysql -N -B "${DB_ARGS[@]}" -e \
  "SELECT table_name FROM information_schema.tables WHERE table_schema='$DB_NAME' ORDER BY table_name" \
  | sed 's/^/  /'
