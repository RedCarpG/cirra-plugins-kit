// 在多插件仓库（plugins/<id>/）里起一个新插件 / 小游戏：把起步清单一次生成好（模板在 templates/）。
//
//   cirra-kit new plugin <id> [--name 中文名]
//   cirra-kit new game <id> [--name 中文名]
//
// id 只许小写字母、数字、短横线（和 build.mjs 的 ID 一样：小写字母开头，2–40 字）；plugins/<id>/ 已存在就拒绝。
// 生成的文件列在 templates/{common,plugin,game}/，`.tpl` 结尾的会去掉 .tpl、替换 {{id}} {{name}} {{kind}} {{api}} {{date}} {{initial}} {{source}}（仓库 origin 的网址）。
// 单插件仓库（根目录有 plugin.json）不用它：新游戏要单独一个仓库时，先在多插件仓库里生成，再搬出去（还没有第二个这样用的，先不做）。
//

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { kitApiVersion } from "./build.mjs";
import { KIT, layoutOf } from "./layout.mjs";

const TEMPLATES = join(KIT, "templates");
export const KINDS = ["plugin", "game"];
/** 和 build.mjs 的 ID 一致。 */
export const ID = /^[a-z][a-z0-9-]{1,39}$/;

/** 模板文件夹里的全部文件，回相对路径。 */
function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [p.slice(base.length + 1).split("\\").join("/")];
  });
}

/** 检查参数。回问题（字符串）或 null。 */
export function checkArgs(root, kind, id) {
  if (layoutOf(root) === "single") return "这是单插件仓库（根目录有 plugin.json）：new 只在多插件仓库（plugins/<id>/）里用";
  if (!KINDS.includes(kind)) return `第一个参数要是 plugin 或 game（现在是 ${kind ?? "空"}）`;
  if (!id) return "缺 id：cirra-kit new " + kind + " <id> [--name 中文名]";
  if (!ID.test(id)) return `id「${id}」不行：要小写字母开头，只许小写字母、数字、短横线，2–40 个字符`;
  if (existsSync(join(root, "plugins", id))) return `plugins/${id}/ 已经有了，不覆盖（插件 id 定了不改）`;
  return null;
}

/** 仓库在哪（plugin.json 的 source）：origin 的网址换成 https，没有就空着。 */
export function sourceOf(root) {
  try {
    const url = execFileSync("git", ["-C", root, "remote", "get-url", "origin"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return url.replace(/^git@github\.com:/, "https://github.com/").replace(/\.git$/, "");
  } catch {
    return "";
  }
}

/**
 * 生成 plugins/<id>/。回写出的文件（相对 plugins/<id>/）。
 * @param {string} root 仓库根目录
 * @param {"plugin"|"game"} kind
 */
export function scaffold(root, kind, id, opts = {}) {
  const problem = checkArgs(root, kind, id);
  if (problem) throw new Error(problem);
  const name = (opts.name ?? id).trim() || id;
  const vars = {
    id,
    name,
    kind,
    api: kitApiVersion(),
    date: opts.date ?? new Date().toISOString().slice(0, 10),
    initial: [...name][0] ?? "?",
    source: opts.source ?? sourceOf(root),
  };
  const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));
  const out = join(root, "plugins", id);
  const written = [];
  for (const group of ["common", kind]) {
    const dir = join(TEMPLATES, group);
    if (!existsSync(dir)) continue;
    for (const rel of walk(dir)) {
      // 模板文件都要 .tpl 结尾（免得被类型检查、测试当成仓库自己的文件）；不带的不要
      if (!rel.endsWith(".tpl")) continue;
      let target = rel.slice(0, -4);
      if (target.endsWith("/gitkeep") || target === "gitkeep") target = target.replace(/gitkeep$/, ".gitkeep");
      const dest = join(out, target);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, fill(readFileSync(join(dir, rel), "utf8")));
      written.push(target);
    }
  }
  return written.sort();
}

/** 生成后打印的「接下来做什么」。 */
export function nextSteps(kind, id) {
  const lines = [
    `1. 改 plugins/${id}/plugin.json：description、uses，还有 permissions（联网的地址、起的程序、改的文件、开端口、替她说话；照实写，没有就留空）。`,
    "2. 仓库有代码地图的，在表里加一行（插件叫什么、干什么、值得先看的文件）。",
    `3. npm run build -- ${id}`,
    `4. npx vitest run plugins/${id}`,
    "5. npm run typecheck",
  ];
  if (kind === "game") {
    lines.push(
      `6. 改 plugins/${id}/plugin.json 的 game 段（stage、window、tags、cover；怎么填看 plugins/${id}/README.md），换掉 web/icon.svg、web/cover.svg。`,
      `7. 把 plugins/${id}/docs/README.md 的现状写起来；CLAUDE.md 里「按需删」的条目，用不上的删掉。`,
    );
  } else lines.push(`6. 换掉 web/icon.svg；把 README.md 写成给用户看的说明。`);
  lines.push("规矩：插件之间不互相 import，只经 cirra.*；插件 id 定了不改。");
  return lines;
}

