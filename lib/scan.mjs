// 扫整个仓库有没有不该公开的东西（cirra-kit scan，CI 每次都跑）：git 跟踪的每个文本文件，一行一行查。
//
//   cirra-kit scan            查个人路径、各家密钥、私钥、邮箱、开发记录的口气、私人的字（git 邮箱、CIRRA_DIST_PRIVATE）
//   cirra-kit scan --links    再查链到 GitHub 的仓库外人打不打得开（私有的、删了的、改名没跳转的都算）；要联网
//
// 故意要留的一行（测试里造的假密钥、CI 里拉私有仓库的那行）在同一行写上 scan:allow。
// 只查现在的文件，不查历史：历史已经公开了，改不回来；要查历史用 gitleaks 这类工具。

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FORBIDDEN } from "./dist.mjs";

export const ALLOW = "scan:allow";

/** 仓库里出现就要报的（在发布包的规则上加了邮箱、开发记录；源码映射那条只对编出来的包有意义）。 */
export const RULES = [
  ...FORBIDDEN.filter((r) => !r.what.startsWith("源码映射")),
  { what: "邮箱", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, ok: (m) => OK_EMAIL.test(m) },
  { what: "开发记录的口气（用户原话、谁定的）", re: /用户(?:定|说|嫌|原话|要求)/ }, // scan:allow
];

/** 不算私人邮箱的：示例域名、GitHub 和 Anthropic 的 noreply、npm 包里常见的作者占位。 */
const OK_EMAIL = /(?:@|\.)(?:example\.(?:com|org|net)|example|test|invalid|localhost)$|noreply|no-reply|@users\.noreply\.github\.com$/i;

/** 按扩展名猜是不是二进制（图片、字体、包），这些不查。 */
const BINARY = /\.(?:png|jpe?g|gif|webp|ico|bmp|woff2?|ttf|otf|zip|cirraplugin|gz|wasm|mp[34]|wav|ogg|pdf)$/i;
/** 锁文件里全是 registry 的网址和哈希，不查。 */
const SKIP = /(?:^|\/)package-lock\.json$/;

/** git 跟踪的文件（相对仓库根目录，正斜杠）。 */
export function trackedFiles(root) {
  return execFileSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
}

/**
 * 查一段文字。回 [{ line, what, text }]；`file` 只用来写进结果。
 * `privateStrings`：别处来的私人字（git 邮箱、CIRRA_DIST_PRIVATE），大小写都算。
 */
export function scanText(text, privateStrings = []) {
  const found = [];
  const lines = text.split(/\r?\n/);
  const priv = privateStrings.map((s) => s.toLowerCase()).filter(Boolean);
  lines.forEach((line, i) => {
    if (line.includes(ALLOW)) return;
    for (const rule of RULES) {
      const re = new RegExp(rule.re.source, rule.re.flags.includes("g") ? rule.re.flags : `${rule.re.flags}g`);
      for (const m of line.matchAll(re)) {
        if (rule.ok?.(m[0])) continue;
        found.push({ line: i + 1, what: rule.what, text: m[0] });
        break;
      }
    }
    const lower = line.toLowerCase();
    if (priv.some((s) => lower.includes(s))) found.push({ line: i + 1, what: "私人的字（git 邮箱或 CIRRA_DIST_PRIVATE 里的一项）", text: "" });
  });
  return found;
}

/** 查整个仓库。回 [{ file, line, what, text }]。 */
export function scanRepo(root, privateStrings = [], files = trackedFiles(root)) {
  const out = [];
  for (const file of files) {
    if (BINARY.test(file) || SKIP.test(file)) continue;
    let text;
    try {
      text = readFileSync(join(root, file), "utf8");
    } catch {
      continue; // 删了还没提交的
    }
    if (text.includes("\0")) continue; // 没认出来的二进制
    for (const f of scanText(text, privateStrings)) out.push({ file, ...f });
  }
  return out;
}

/** 文字里链到的 GitHub 仓库（owner/name，去重）；scan:allow 那行不算。 */
export function githubRepos(text) {
  const out = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (line.includes(ALLOW)) continue;
    for (const m of line.matchAll(/(?:github\.com|raw\.githubusercontent\.com)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/g)) {
      const name = m[2].replace(/\.git$/, "");
      if (m[1] === "orgs" || m[1] === "sponsors" || m[1] === "settings") continue;
      out.add(`${m[1]}/${name}`);
    }
  }
  return [...out];
}

/**
 * 链到的仓库外人打不打得开：不带登录问 GitHub API，404 的（私有、删了）报出来。
 * `fetchImpl` 给测试换。回 [{ repo, files, why }]。
 */
export async function deadRepoLinks(root, files = trackedFiles(root), fetchImpl = fetch) {
  const where = new Map();
  for (const file of files) {
    if (BINARY.test(file) || SKIP.test(file)) continue;
    let text;
    try {
      text = readFileSync(join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const repo of githubRepos(text)) where.set(repo, [...(where.get(repo) ?? []), file]);
  }
  const dead = [];
  // CI 里给 CIRRA_SCAN_TOKEN（Actions 自带的 GITHUB_TOKEN：只看得到本仓库和公开仓库，别的私有仓库照样 404），免得撞上不登录的限额。
  // 不用 GITHUB_TOKEN、gh 的登录：本机那个看得到你自己的私有仓库，私有的就会被当成打得开。
  const token = process.env.CIRRA_SCAN_TOKEN;
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "cirra-kit-scan", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  for (const [repo, inFiles] of where) {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}`, { headers });
    if (res.status === 404) dead.push({ repo, files: inFiles, why: "外人打不开（私有或不存在）" });
    else if (!res.ok) throw new Error(`问 GitHub ${repo} 回了 ${res.status}（多半是不登录时每小时 60 次的限额到了），过一会儿再跑`);
  }
  return dead;
}
