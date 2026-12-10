import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const MAX_BYTES = 80 * 1024 * 1024;

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function copyDir(from, to) {
  if (!existsSync(from)) throw new Error(`缺少目录：${from}`);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
}

function collect(dir, files = [], dirs = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      dirs.push(path);
      collect(path, files, dirs);
    } else {
      files.push(path);
    }
  }
  return { files, dirs };
}

function cleanDist() {
  const { files, dirs } = collect(dist);

  for (const file of files) {
    if (/\.(ts|tsx|map)$/.test(file)) rmSync(file, { force: true });
  }
  for (const dir of dirs) {
    if (dir.split(sep).includes("src") || dir.split(sep).includes("tests")) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

function assertClean() {
  const { files } = collect(dist);
  const leftovers = files.filter((file) => /\.(ts|tsx)$/.test(file));
  if (leftovers.length) {
    console.error(`dist 中仍有源码文件：${leftovers.join(", ")}`);
    process.exit(1);
  }
}

function report() {
  const { files } = collect(dist);
  const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
  console.log(
    `dist 体积 ${(bytes / 1024 / 1024).toFixed(2)} MB，文件数 ${files.length}`,
  );
  if (bytes > MAX_BYTES) {
    console.error("dist 超过 80MB，请先检查依赖打包。");
    process.exit(1);
  }
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

console.log("1/6 构建 Next.js");
run("npm", ["run", "build"]);

console.log("2/6 复制 standalone");
copyDir(join(root, ".next", "standalone"), dist);

console.log("3/6 复制 static");
copyDir(join(root, ".next", "static"), join(dist, ".next", "static"));

console.log("4/6 复制 public 与 drizzle");
copyDir(join(root, "public"), join(dist, "public"));
copyDir(join(root, "drizzle"), join(dist, "drizzle"));

console.log("5/6 打包自定义 server");
run("npx", [
  "esbuild",
  "server.ts",
  "--bundle",
  "--platform=node",
  "--format=cjs",
  "--external:next",
  "--outfile=dist/server.cjs",
]);

console.log("6/6 清理源码文件并检查体积");
cleanDist();
assertClean();
report();
