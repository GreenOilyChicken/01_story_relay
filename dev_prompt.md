你是一名独立开发者，从零实现「接力写」的 MVP。这是一个 C 端产品，UI 质量直接决定留存，请把界面当成作品做，不要套模板。

## 产品

多人实时接力写故事。一间房一条故事线，同一时刻只有一个句位开放，任何人抢到后写 1-10 个字，提交后句位刷新。目标用户是两类人：想合作写短篇但懒得动笔的人，以及故意把故事写歪、比谁接得更离谱的搞怪用户。搞怪不是异常行为，是核心玩法之一，不要做任何"纠正"设计。

北极星指标是每晚写完的完整故事数，所以产品必须让一个故事在 10 分钟内能被写完。

## 技术栈（固定，不要替换）

- Next.js 15 App Router + TypeScript
- Tailwind CSS v4，只用自定义 token，不碰默认色板
- Node 24 LTS
- 数据库：MySQL 8（InnoDB），驱动 `mysql2` 连接池，ORM 用 Drizzle（运行时纯 JS，无原生二进制，便于打进 dist）
- 迁移：`drizzle-kit` 生成 SQL，随产物部署，进程启动时自动执行
- 实时：Next.js 自定义 server + ws，长连接必须跑在有状态进程上，不要用 serverless
- 认证：Auth.js v5 的 GitHub provider；另加邀请码 + 邮箱验证码（nodemailer + 免费 SMTP）
- 人机验证：Cloudflare Turnstile
- 敏感词：本地词库（开源敏感词包），不接付费审核
- 构建：esbuild 打服务端，产物统一输出到 `dist/`，服务器只跑产物
- 不用 SQLite，也不用 Prisma：SQLite 扛不住多人并发写，Prisma 的查询引擎二进制会让 dist 打包和跨平台部署变复杂

## MVP 功能

1. 房间列表（公开房）与私密房（邀请链接），房主可设目标字数
2. 房间页：正文、当前句位、参与者、输入条
3. 句位租约：抢到后 30 秒有效，提交或超时释放，释放后 5 秒冷却
4. 输入 1-10 字，实时字数提示，硬截断
5. 提交后广播给房内所有人，断线重连补齐历史
6. 达到目标字数自动封笔，生成成品页，可导出长图
7. 游客可围观不可写；写之前必须登录
8. 敏感词本地过滤，命中则拒收并提示

## 数据模型（MySQL 8，utf8mb4）

```sql
CREATE TABLE users (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider   VARCHAR(16)  NOT NULL,            -- github / email
  login      VARCHAR(64)  NOT NULL,
  email      VARCHAR(128) NULL,
  avatar_url VARCHAR(512) NULL,
  status     TINYINT      NOT NULL DEFAULT 1,  -- 1 正常 0 封禁
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_provider_login (provider, login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE invite_codes (
  code       VARCHAR(32) PRIMARY KEY,
  created_by BIGINT UNSIGNED NOT NULL,
  used_count INT NOT NULL DEFAULT 0,
  max_uses   INT NOT NULL DEFAULT 5,
  expires_at DATETIME(3) NULL,
  KEY idx_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rooms (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug           VARCHAR(32) NOT NULL,
  title          VARCHAR(64) NOT NULL,
  owner_id       BIGINT UNSIGNED NOT NULL,
  is_private     TINYINT NOT NULL DEFAULT 0,
  target_words   INT NOT NULL DEFAULT 300,
  status         TINYINT NOT NULL DEFAULT 0,   -- 0 进行中 1 封笔
  lock_holder    BIGINT UNSIGNED NULL,
  lock_token     CHAR(36) NULL,
  lock_expires   DATETIME(3) NULL,
  sentence_count INT NOT NULL DEFAULT 0,
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_slug (slug),
  KEY idx_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sentences (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id    BIGINT UNSIGNED NOT NULL,
  seq        INT NOT NULL,
  content    VARCHAR(32) NOT NULL,             -- 1-10 个汉字，按字符计
  user_id    BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_room_seq (room_id, seq),       -- 顺序号唯一，天然防重复插入
  KEY idx_room_created (room_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE likes (
  user_id     BIGINT UNSIGNED NOT NULL,
  sentence_id BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, sentence_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

时间统一存 UTC，展示时按客户端时区转换。

句位抢占用事务加行锁，不要用内存锁，也不要只靠单条 UPDATE：

```sql
START TRANSACTION;
SELECT lock_expires FROM rooms WHERE id = ? FOR UPDATE;
-- 可抢则继续，否则回滚
UPDATE rooms
   SET lock_holder = ?, lock_token = ?, lock_expires = NOW(3) + INTERVAL 30 SECOND
 WHERE id = ?;
COMMIT;
```

提交时在同一事务内校验 `lock_token`、插入 `sentences`、`sentence_count + 1`、清空锁；`uk_room_seq` 冲突就回滚重来。连接池大小按 VPS 配，默认 10，并显式设置 `connectionLimit` 与 `waitForConnections`。

## 实时协议

- 客户端 → 服务端：`claim` / `submit{content, token}` / `release`
- 服务端 → 客户端：`state{sentences, lock}` / `claimed{expiresAt}` / `appended{sentence}` / `finished`
- 所有写操作服务端二次校验：字数、句位归属、冷却、限频

## 构建与部署（产物是 dist，源码不上服务器）

服务器上只有构建产物，没有 `.ts`/`.tsx` 源码，也不执行 `npm install`。按下面实现。

**next.config.ts**

```ts
export default { output: 'standalone' }
```

**scripts/build.mjs**，一条 `npm run build:dist` 产出 `dist/`：

1. `next build`
2. 把 `.next/standalone/` 全部复制到 `dist/`
3. 把 `.next/static/` 复制到 `dist/.next/static/`
4. 把 `public/` 复制到 `dist/public/`，把 `drizzle/` 复制到 `dist/drizzle/`
5. 打包自定义 server：`esbuild server.ts --bundle --platform=node --format=cjs --external:next --outfile=dist/server.cjs`。用 cjs 避免 ESM 与 next 的 CJS 互操作问题；ws 会被打进产物，next 从 dist 内的 node_modules 解析
6. 清理 `dist` 里所有 `*.ts`、`*.tsx`、`*.map`、`src/`、`tests/`
7. 打印 dist 体积与文件数

**dist 结构**

```
dist/
├── server.cjs          自定义 server，含 WebSocket
├── .next/              编译产物 + static
├── public/             字体、图标
├── drizzle/            迁移 SQL，启动时自动执行
├── node_modules/       standalone 自带的最小依赖
└── package.json
```

**服务器侧**

- 上传：`rsync -az --delete dist/ user@host:/opt/relay-write/app/`
- 启动：`node /opt/relay-write/app/server.cjs`，由 systemd 托管，全程不执行 `npm install`
- 数据库：服务器本机装 MySQL 8（`apt install mysql-server`），建库 `relay_write`，字符集 `utf8mb4`；连接串 `DATABASE_URL=mysql://relay:密码@127.0.0.1:3306/relay_write` 写进 `.env`
- 迁移：`drizzle-kit generate` 产出的 SQL 随 dist 部署到 `dist/drizzle`，进程启动时用 `drizzle-orm/mysql2/migrator` 自动执行，失败即退出
- 环境变量：非敏感默认值构建时写入；secrets（`DATABASE_URL`、`GITHUB_SECRET`、`SMTP_PASSWORD`、`TURNSTILE_SECRET`）只写在服务器 `/opt/relay-write/.env`，由 systemd 的 `EnvironmentFile` 注入，绝不进 dist
- 备份：每天 `mysqldump relay_write | gzip` 存到 `/opt/relay-write/backup/`，保留 7 天

**硬性约束**

- 不在服务器上构建，也不把仓库 clone 到服务器
- 不用 SQLite、better-sqlite3 等嵌入式或原生模块，也不引 Prisma
- 部署前自检：`find dist -name "*.ts" -o -name "*.tsx"` 必须为空
- `dist` 体积控制在 80MB 以内，超了先查有没有把 devDependencies 带进去
- 若 esbuild 打包 `mysql2` 时报动态 require，改为 `--external:mysql2`，并在构建脚本里把 `node_modules/mysql2` 及其依赖复制进 dist

## UI 设计规范（最重要，逐条执行）

**风格定调**：纸感 + 铅字 + 印章红。像一本正在被很多人同时书写的旧书，不像一个 SaaS 后台。

**禁用清单（出现任何一条都算失败）**
- 紫、蓝、青的渐变，玻璃拟态，发光阴影，霓虹描边
- 居中大标题 + 副标题 + 两个按钮的 hero 区
- 三张等宽卡片 + emoji 当图标
- 24px 大圆角 + 大阴影的卡片墙
- 标题用 Inter / Roboto / system-ui 默认字体
- "开启你的创作之旅""让创作更简单"这类形容词文案
- 自动深色模式（先只做浅色）
- 无意义的骨架屏和全屏 loading

**设计 token**
```
纸白  #FAF7F0   页面底色
纸黄  #F2ECE0   次级区块
墨    #1C1A17   正文
灰    #6B655C   辅助文字
线    #DED6C7   1px 分隔线
朱红  #B3392B   强调、当前句位、错误
墨绿  #3F6B4F   在线、完成
```

**字体**
- 标题与故事正文：霞鹜文楷（LXGW WenKai），本地自托管 woff2，`font-display: swap`
- 界面文字：系统无衬线栈，不用 web font
- 正文 18px / 行高 1.9 / 字间距 0.02em

**布局**
- 桌面：三栏。左 240px 房间列表（细线分隔，不是卡片），中 640px 故事正文，右 200px 参与者
- 移动：单栏，正文铺满，底部固定输入条，安全区留白
- 全部左对齐为主，不要居中堆叠
- 用 1px 线和小间距建立层级，不用阴影

**关键交互**
- 当前句位就是正文末尾的一个闪烁竖线 + 剩余秒数，不要弹窗、不要遮罩
- 输入条只显示剩余字数（如 `还可写 7 字`），不放大按钮，回车提交
- 抢到句位时，输入条从底部滑入 120ms，不加弹跳
- 新句子淡入并上移 4px，200ms，`cubic-bezier(0.2, 0, 0, 1)`，全站只保留这一处主要动效
- 参与者头像 24px 圆形，正在写的人名字后加一个 4px 朱红圆点
- 空状态写一句具体的话，例如"这个故事还没有第一句"，不写"暂无数据"

**文案**
- 按钮是动作："抢一句""交出去""导出这张长图"
- 标题是事实："正在写：地铁末班车"
- 不出现感叹号，不用"哦""啦"

## 验收标准

- 375px 宽度下无横向滚动，输入条不被键盘遮挡
- 两个浏览器同时进房，A 提交后 B 在 300ms 内看到新句子
- 句位 30 秒未提交自动释放，第三个人能抢到
- 输入第 11 个字被硬截断，不报错不抖动
- 断网 30 秒后重连，历史句子完整补齐
- Lighthouse 移动端性能 ≥ 85，首屏 LCP < 2.5s
- 首页和房间页各截一张 375px 图，自己先看一眼是否像模板
- `find dist -name "*.ts" -o -name "*.tsx"` 输出为空，`dist` 体积 < 80MB
- 服务器上只有 `dist`，`node dist/server.cjs` 在不执行 `npm install` 的情况下能启动并跑通一次完整接力
- 在空库上首次启动能自动建表，重复启动不报错

## Agent Skills（开工前安装，按步骤使用）

开工前先装好下面这些 skill，后面每一步都依赖它们：

```bash
npx skills add anthropics/skills --skill frontend-design theme-factory web-artifacts-builder webapp-testing canvas-design skill-creator --agent claude-code -g -y
npx skills add vercel-labs/agent-skills --skill web-design-guidelines --agent claude-code -g -y
npx skills add vercel-labs/next-skills --skill '*' --agent claude-code -g -y
```

Claude Code 里也可以 `/plugin marketplace add anthropics/skills` 之后按需启用。

| skill | 来源 | 用在哪一步 | 解决什么 |
| --- | --- | --- | --- |
| frontend-design | Anthropic 官方 | 全程，从第 0 步开始 | 产出有明确设计语言的生产级界面，专门对抗"AI 生成美学" |
| web-design-guidelines | Vercel Labs | 静态版出来后评审 | 间距、层级、对比度、可访问性 |
| theme-factory | Anthropic 官方 | 定 token 时 | 生成并统一配色与字体主题，避免东一块西一块 |
| web-artifacts-builder | Anthropic 官方 | 第 0 步 | 先用单页 artifact 出可交互原型，确认视觉方向再写业务代码 |
| webapp-testing | Anthropic 官方 | 验收阶段 | Playwright 跑 375px、双浏览器并发、断线重连 |
| next-skills | Vercel Labs | 实现阶段 | Next.js 15 的 RSC、缓存、版本升级最佳实践 |
| canvas-design | Anthropic 官方 | 后续画布版本 | 故事树的可视化构图与版式 |
| skill-creator | Anthropic 官方 | 收尾 | 把本项目的设计 token 和 UI 规则固化成 `relay-write-ui` 自定义 skill |

使用规则：

- 第 0 步必须先用 `web-artifacts-builder` + `frontend-design` 做出首页和房间页的静态原型，截图给我确认，确认前不要写任何业务逻辑
- 每次改 UI 都重新过一遍 `frontend-design` 的检查清单，不要凭记忆
- `webapp-testing` 的用例必须覆盖：375px 无横向滚动、双端 300ms 内同步、句位超时释放、第 11 字截断
- 项目跑通后用 `skill-creator` 生成 `relay-write-ui`，把 token、字体、禁用清单写进去，后续迭代自动加载

## 交付顺序

0. 安装 skill，用 `web-artifacts-builder` + `frontend-design` 出首页与房间页的静态原型，附 375px 与 1440px 两版截图
1. 原型确认后，搭 Next.js 骨架 + 设计 token + 全局字体
2. 认证（GitHub + 邀请码/邮箱）+ 房间 CRUD
3. WebSocket 与句位租约
4. 输入、校验、敏感词、封笔
5. 成品页与导出
6. `webapp-testing` 跑验收，`skill-creator` 固化 UI skill
7. 写 `build.mjs` 与 `deploy.sh`，产出 dist，在服务器上只用产物启动并跑通一次完整接力

每完成一步停下来让我确认，不要一口气写完。
