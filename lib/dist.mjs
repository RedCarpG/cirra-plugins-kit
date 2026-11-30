// 发布到公开仓库 RedCarpG/cirra-plugins-dist 之前的准备（README「发布」）：编、打包要发的插件，查包里有没有不该公开的东西，
// 写出 index.json（格式在 lib/dist-index.ts）和要传到 GitHub Release 的包。这个脚本不往外推任何东西。
//
//   cirra-kit dist --out <目录>                 默认名单：这个仓库里 official: true、不在 dist.exclude.json 里的
//   cirra-kit dist --out <目录> --only a,b      只更新这几个
//   cirra-kit dist --out <目录> --remove x,y    从 index.json 拿掉别的仓库的、或者已经删了的插件（这个仓库里还有的用 dist.exclude.json）
//   cirra-kit dist --out <目录> --repo o/name   换一个公开仓库（下载地址跟着变）
//
// 几个仓库发到同一份 index.json：每个仓库只动自己有的插件的条目，别的仓库的条目原样留着（跑之前先 git pull 公开仓库）。
// 这个仓库里不在名单上的（改成非官方、排除了）从列表里拿掉；这个仓库里已经没有的插件，脚本认不出是谁的，要 --remove。
//
// <目录> 一般就是 cirra-plugins-dist 的本地克隆：
//   <目录>/index.json                    提交进仓库（根目录）
//   <目录>/release/<id>-<版本>.cirraplugin 传到 Release <id>-v<版本>，不提交（release/ 里自带一个忽略全部的 .gitignore）
//   <目录>/release/publish.txt           这次要建的 Release 的 gh 命令
//
//
// 查包：私人路径、密钥样的串、docs/local、源码映射、打进仓库外的文件是错，有一个就不写 index.json； scan:allow（规则的说明）
// 打进没有开源许可的依赖是提醒（自己的包可以，但要知道）。另外查 git 的 user.email 和环境变量 CIRRA_DIST_PRIVATE（逗号隔开）里的字。

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { buildAll } from "./build.mjs";
import { KIT, KIT_NAME, pluginsOf } from "./layout.mjs";
import { packAll } from "./pack.mjs";

export const DEFAULT_REPO = "RedCarpG/cirra-plugins-dist";
export const EXCLUDE_FILE = "dist.exclude.json";

/** 测试、示例里常用的占位用户名：`C:\Users\me`、`/home/runner` 这种不算个人路径（真的用户名照样报）。 */
export const PLACEHOLDER_USER = /^(?:me|u|you|user|username|name|someone|somebody|nobody|x|foo|bar|alice|bob|example|test|runner|default|public|<[^>]*>|\.\.\.|…|%USERNAME%|\$USER|\$\{USER\})$/i;

/** 包里出现就不能发的。re 对着包里每个文本文件查；ok(匹配) 回 true 的那一处不算。 */
export const FORBIDDEN = [
  {
    what: "Windows 的个人路径",
    re: /\b[A-Za-z]:(?:[\\/]+)(Users|Project|Projects|Documents and Settings)(?:[\\/]+)([^\\/"'`\s)]*)/gi,
    ok: (m) => /^users$/i.test(m[1]) && PLACEHOLDER_USER.test(m[2]),
  },
  // 冒号后面的是 Windows 路径，上一条管 scan:allow
  { what: "macOS、Linux 的个人路径", re: /(?<![\w.:])\/(?:home|Users)\/([A-Za-z0-9._-]+)\//g, ok: (m) => PLACEHOLDER_USER.test(m[1]) },
  { what: "docs/local（本机的私人说明）", re: /docs[\\/]+local\b/ }, // scan:allow（规则本身）
  { what: "GitHub 令牌", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})/ },
  { what: "Anthropic、OpenAI 密钥", re: /\bsk-(?:ant-[A-Za-z0-9_-]{20,}|proj-[A-Za-z0-9_-]{20,}|[A-Za-z0-9]{40,})/ },
  { what: "Slack 令牌", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { what: "AWS 密钥", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { what: "Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { what: "Notion 密钥", re: /\b(?:ntn|secret)_[A-Za-z0-9]{40,}/ },
  { what: "Telegram 机器人密钥", re: /\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/ },
  { what: "私钥", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { what: "源码映射的原文（sourcesContent）", re: /"sourcesContent"\s*:/ },
];

/** 开源许可里不算「能随便分发」的写法。 */
const NOT_OPEN = /^(?:UNLICENSED|SEE LICENSE.*|PROPRIETARY|)$/i;

/** dist.exclude.json 的 exclude（文件没有就是空的）。 */
export function readExclude(root) {
  const file = join(root, EXCLUDE_FILE);
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, "utf8"));
  const list = Array.isArray(data) ? data : data?.exclude;
  if (!Array.isArray(list) || !list.every((s) => typeof s === "string")) throw new Error(`${EXCLUDE_FILE}：exclude 要是插件 id 的数组`);
  return list;
}

/** lib/dist-index.ts 是 TS：用 esbuild 转一下再 import（老一点的 Node 22 不会自己去掉类型）。 */
async function loadIndexModule() {
  const { transform } = await import("esbuild");
  const src = readFileSync(join(KIT, "lib", "dist-index.ts"), "utf8");
  const { code } = await transform(src, { loader: "ts", format: "esm", target: "node22" });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

function filesUnder(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p));
    else out.push(p);
  }
  return out;
}

/** 别处（git 的邮箱、CIRRA_DIST_PRIVATE）来的私人字，代码里不写。 */
export function privateStringsFromEnv() {
  const out = [];
  try {
    const email = execFileSync("git", ["config", "--get", "user.email"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (email) out.push(email);
  } catch {
    // 没设就不查
  }
  for (const s of (process.env.CIRRA_DIST_PRIVATE ?? "").split(",")) if (s.trim()) out.push(s.trim());
  return out;
}

/** esbuild 把字符串里的非 ASCII 字写成 \uXXXX：中文的私人字也要照这个样子找。 */
const escapeNonAscii = (s) => s.replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`);

/** esbuild 打包时在每段代码前写的 `// <路径>`：认出打进来的依赖和仓库外的文件。 */
function bundledSources(code) {
  const packages = new Set();
  const outside = new Set();
  for (const m of code.matchAll(/^\/\/ (\S+\.(?:[cm]?[jt]sx?|json))$/gm)) {
    const path = m[1];
    if (path.startsWith("../")) outside.add(path);
    const nm = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\/(?!.*node_modules\/)/.exec(path);
    if (nm) packages.add(nm[1]);
  }
  return { packages: [...packages].sort(), outside: [...outside].sort() };
}

function licenseOf(root, pluginDir, name) {
  for (const base of [pluginDir, root]) {
    const file = join(base, "node_modules", name, "package.json");
    if (existsSync(file)) {
      const pkg = JSON.parse(readFileSync(file, "utf8"));
      const license = typeof pkg.license === "string" ? pkg.license : (pkg.license?.type ?? "");
      return { license, private: pkg.private === true };
    }
  }
  return { license: "", private: false };
}

/**
 * 查一个编好的插件文件夹（dist/<id>/，源码映射不算：不进包）。
 * 回 { errors, warnings, packages }：errors 有东西就不能发。
 */
export function scanPlugin(root, id, privateStrings = [], pluginDir = join(root, "plugins", id)) {
  const dir = join(root, "dist", id);
  const errors = [];
  const warnings = [];
  let packages = [];
  for (const file of filesUnder(dir)) {
    const name = relative(dir, file).split(sep).join("/");
    if (name.endsWith(".map")) continue;
    const data = readFileSync(file);
    if (data.includes(0)) continue; // 二进制（图片这些）
    const text = data.toString("utf8");
    for (const { what, re, ok } of FORBIDDEN) {
      const m = [...text.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`))].find((x) => !ok?.(x));
      if (m) errors.push(`${name}：${what}（「${m[0].slice(0, 40)}」）`);
    }
    const lower = text.toLowerCase();
    for (const s of privateStrings) {
      if ([s, escapeNonAscii(s)].some((form) => lower.includes(form.toLowerCase()))) errors.push(`${name}：有私人的字（git 邮箱或 CIRRA_DIST_PRIVATE 里的一项）`);
    }
    if (/\.m?js$/.test(name)) {
      const found = bundledSources(text);
      for (const p of found.outside) errors.push(`${name}：打进了仓库外的文件 ${p}`);
      for (const pkg of found.packages) {
        // 工具包自己：打进去的只有 api/ 里主线接口的常量和小函数，不提醒
        if (pkg === KIT_NAME) continue;
        const { license, private: isPrivate } = licenseOf(root, pluginDir, pkg);
        if (isPrivate || NOT_OPEN.test(license)) warnings.push(`${name}：打进了没有开源许可的依赖 ${pkg}（license: ${license || "没写"}${isPrivate ? "，private" : ""}）`);
      }
      packages = [...new Set([...packages, ...found.packages])].sort();
    }
  }
  return { errors, warnings, packages };
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
export const tagOf = (id, version) => `${id}-v${version}`;
export const urlOf = (repo, id, version) => `https://github.com/${repo}/releases/download/${tagOf(id, version)}/${id}-${version}.cirraplugin`;

/** plugin.json 的 migrate.ids：以前用过的 id（去重，去掉不像 id 的和自己）。 */
export function formerIdsOf(manifest) {
  const ids = Array.isArray(manifest.migrate?.ids) ? manifest.migrate.ids : [];
  return [...new Set(ids.filter((x) => typeof x === "string" && /^[a-z][a-z0-9-]{1,39}$/.test(x) && x !== manifest.id))];
}

/** plugin.json + 包 → index.json 的一项。 */
export function entryOf(manifest, pkg, repo) {
  const formerIds = formerIdsOf(manifest);
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description ?? "",
    version: manifest.version,
    ...(manifest.group ? { group: manifest.group } : {}),
    uses: manifest.uses ?? [],
    api: manifest.cirra.api,
    permissions: manifest.permissions ?? {},
    accounts: (manifest.accounts ?? []).map((a) => ({ label: a.label })),
    size: pkg.length,
    sha256: sha256(pkg),
    url: urlOf(repo, manifest.id, manifest.version),
    official: manifest.official === true,
    // 小游戏：游戏中心的「找新游戏」靠它认
    ...(manifest.game ? { game: true } : {}),
    // 改过 id：装着旧 id 的当成同一个插件更新
    ...(formerIds.length ? { formerIds } : {}),
  };
}

/**
 * 编、打包、查、写 index.json。出错（名单不对、包里有不该公开的、版本没升内容却变了）就抛，什么都不写。
 * 回 { index, plugins: [{ id, version, file, size, sha256, tag, isNew, packages, warnings }], commands }。
 */
export async function distAll({ root, out, only = [], remove = [], repo = DEFAULT_REPO, now = new Date(), privateStrings = [] }) {
  if (!out) throw new Error("要 --out <目录>");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`--repo 要写成 owner/name：${repo}`);
  const { DIST_INDEX_FORMAT, checkDistIndex, parseDistIndex } = await loadIndexModule();

  const found = pluginsOf(root);
  const all = found.map((p) => p.id);
  const dirOf = Object.fromEntries(found.map((p) => [p.id, p.dir]));
  const manifests = Object.fromEntries(found.map((p) => [p.id, JSON.parse(readFileSync(join(p.dir, "plugin.json"), "utf8"))]));
  const exclude = readExclude(root);
  const unknownExcluded = exclude.filter((id) => !all.includes(id));
  if (unknownExcluded.length) throw new Error(`${EXCLUDE_FILE} 里有这个仓库没有的：${unknownExcluded.join("、")}`);
  const ownRemoved = remove.filter((id) => all.includes(id));
  if (ownRemoved.length) throw new Error(`--remove 的 ${ownRemoved.join("、")} 在这个仓库里：撤下自己的插件写进 ${EXCLUDE_FILE}`);
  const whyNot = (id) => {
    if (!all.includes(id)) return "这个仓库里没有";
    if (manifests[id].official !== true) return "official 不是 true";
    if (exclude.includes(id)) return `在 ${EXCLUDE_FILE} 里`;
    return null;
  };
  const eligible = all.filter((id) => !whyNot(id));
  const refused = only.map((id) => [id, whyNot(id)]).filter(([, why]) => why);
  if (refused.length) throw new Error(`这些不能发：${refused.map(([id, why]) => `${id}（${why}）`).join("、")}`);
  const targets = only.length ? [...new Set(only)].sort() : eligible;
  if (!targets.length) throw new Error("没有要发的插件");

  await buildAll(root, targets);
  const files = packAll(root, targets);

  const indexFile = join(out, "index.json");
  const previous = existsSync(indexFile) ? parseDistIndex(readFileSync(indexFile, "utf8")) : null;
  const before = new Map((previous?.plugins ?? []).map((p) => [p.id, p]));

  const errors = [];
  const plugins = [];
  const entries = [];
  for (const id of targets) {
    const manifest = manifests[id];
    const file = files.find((f) => basename(f) === `${id}-${manifest.version}.cirraplugin`);
    const pkg = readFileSync(file);
    const entry = entryOf(manifest, pkg, repo);
    const scan = scanPlugin(root, id, privateStrings, dirOf[id]);
    for (const e of scan.errors) errors.push(`${id}：${e}`);
    const stillHere = (entry.formerIds ?? []).filter((x) => all.includes(x));
    if (stillHere.length) errors.push(`${id}：migrate.ids 的 ${stillHere.join("、")} 还是这个仓库里的另一个插件`);
    const old = before.get(id);
    if (old && old.version === entry.version && old.sha256 !== entry.sha256) {
      errors.push(`${id}：${entry.version} 已经发过，内容变了（sha256 对不上）：改了要先升 plugin.json 的 version`);
    }
    entries.push(entry);
    plugins.push({
      id,
      version: entry.version,
      file,
      size: entry.size,
      sha256: entry.sha256,
      tag: tagOf(id, entry.version),
      isNew: !(old && old.version === entry.version),
      packages: scan.packages,
      warnings: scan.warnings,
    });
  }
  if (errors.length) throw new Error(`不能发：\n${errors.map((e) => `  - ${e}`).join("\n")}`);

  // 别的仓库的条目照旧（--remove 点名的除外）；这个仓库的：--only 时没点到的照旧，不在名单里了的（改成非官方、排除了）拿掉；
  // 改了 id 的，旧 id 那一项拿掉
  const renamedFrom = new Set(entries.flatMap((e) => e.formerIds ?? []));
  const kept = (previous?.plugins ?? []).filter((p) => {
    if (targets.includes(p.id) || remove.includes(p.id) || renamedFrom.has(p.id)) return false;
    return all.includes(p.id) ? eligible.includes(p.id) : true;
  });
  const others = kept.filter((p) => !all.includes(p.id)).map((p) => p.id);
  const removed = (previous?.plugins ?? []).filter((p) => !targets.includes(p.id) && !kept.includes(p)).map((p) => p.id);
  const index = {
    format: DIST_INDEX_FORMAT,
    generatedAt: now.toISOString(),
    plugins: [...kept, ...entries].sort((a, b) => a.id.localeCompare(b.id)),
  };
  const problems = checkDistIndex(index);
  if (problems.length) throw new Error(`生成的 index.json 不对：${problems.join("；")}`);

  const releaseDir = join(out, "release");
  mkdirSync(releaseDir, { recursive: true });
  writeFileSync(join(releaseDir, ".gitignore"), "# 这里的包传到 GitHub Release，不提交\n*\n");
  for (const p of plugins) copyFileSync(p.file, join(releaseDir, basename(p.file)));
  const commands = plugins
    .filter((p) => p.isNew)
    .map((p) => `gh release create ${p.tag} release/${basename(p.file)} -R ${repo} --title "${manifests[p.id].name} ${p.version}" --notes "${p.id} ${p.version}"`);
  writeFileSync(
    join(releaseDir, "publish.txt"),
    [`# 在 ${out} 里跑（先建 Release、传包，再提交 index.json）`, ...(commands.length ? commands : ["# 没有新版本要建 Release"]), ""].join("\n"),
  );
  writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  return { index, plugins, commands, others, removed };
}

/** 命令行参数：--out、--only（可以多次、逗号隔开）、--remove（同）、--repo。 */
export function parseDistArgs(argv) {
  const opts = { only: [], remove: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} 后面要跟一个值`);
      return v;
    };
    const list = () => next().split(",").map((s) => s.trim()).filter(Boolean);
    if (a === "--out") opts.out = next();
    else if (a === "--only") opts.only.push(...list());
    else if (a === "--remove") opts.remove.push(...list());
    else if (a === "--repo") opts.repo = next();
    else throw new Error(`不认识：${a}`);
  }
  return opts;
}

