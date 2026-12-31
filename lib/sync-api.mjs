// 从 Cirra 的源码（cirra-deskpet）复制插件接口：sidecar/src/shared/ 里的 plugin-api.ts 和它引的那几个文件（FILES；后来才有的写在 SINCE）。
// 只能在主线改，这里的是复制来的，头上写着从哪个提交来的；api/SOURCE.json 记着提交和接口版本。
// 副本只放在工具包里（api/），游戏仓库 import "cirra-plugins-kit/api" 用它。
//
//   cirra-kit sync-api [--from <目录>]   从 cirra-deskpet 复制（默认 $CIRRA_DESKPET，再不然是当前目录旁边的 ../cirra-deskpet、上一层的 ../../cirra-deskpet）；只在工具包自己的仓库里跑
//   cirra-kit check-api [--from <目录>]  只比：工具包的副本和那边的不一样就报错（CI 用；游戏仓库里跑比的是装着的那个版本）
//
// 接口文件引了名单里没有的同目录文件：复制、比的时候都报出来（1.47 加 plugin-api-sky.ts 时漏过一次，比的时候还说「一样」）。

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const FILES = ["plugin-api.ts", "settings-schema.ts", "plugin-games.ts", "plugin-api-chat.ts", "plugin-api-theme.ts", "plugin-api-deeds.ts", "plugin-api-tokens.ts", "plugin-api-character.ts", "plugin-api-window.ts", "plugin-api-voice.ts", "plugin-api-links.ts", "plugin-api-sky.ts", "plugin-api-reminders.ts", "plugin-api-connectors.ts", "plugin-api-cloud.ts", "plugin-api-tool-page.ts", "plugin-api-phone.ts", "plugin-api-mail.ts", "plugin-api-needs.ts", "persona-meta.ts", "settings-guidelines.ts", "action-label.ts"];
const SHARED = join("sidecar", "src", "shared");
const MARK = "// ⟪复制自 cirra-deskpet⟫";
/** 后来才有的文件和它出现的接口版本：主线那个提交还没有它（比如主线 DEV-cloud 还没合进新接口）就不复制、不比，这里的那份删掉。 */
export const SINCE = { "plugin-api-theme.ts": "1.33", "plugin-api-deeds.ts": "1.37", "plugin-api-tokens.ts": "1.38", "plugin-api-character.ts": "1.40", "plugin-api-window.ts": "1.41", "plugin-api-voice.ts": "1.44", "plugin-api-links.ts": "1.45", "plugin-api-sky.ts": "1.47", "plugin-api-reminders.ts": "1.52", "plugin-api-connectors.ts": "1.53", "plugin-api-cloud.ts": "1.54", "persona-meta.ts": "1.55", "plugin-api-tool-page.ts": "1.56", "plugin-api-phone.ts": "1.65", "plugin-api-mail.ts": "1.68", "plugin-api-needs.ts": "1.68" };
const older = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] !== y[0] ? x[0] < y[0] : x[1] < y[1];
};

/** 去掉复制时加的头（比较时用），统一换行。 */
export const bodyOf = (text) =>
  text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line, i, all) => !(line.startsWith(MARK) && all.slice(0, i).every((l) => l.startsWith(MARK))))
    .join("\n");

/** 一个接口文件引的同目录文件（`from "./x.js"` → `x.ts`）。 */
export const importsOf = (text) => [...text.matchAll(/from "\.\/([\w-]+)\.js"/g)].map((m) => `${m[1]}.ts`);

/** 那边的接口文件引了、名单里没有的文件。 */
export function unlisted(from) {
  const out = new Set();
  for (const name of FILES) {
    const src = join(from, SHARED, name);
    if (!existsSync(src)) continue;
    for (const f of importsOf(readFileSync(src, "utf8"))) if (!FILES.includes(f)) out.add(f);
  }
  return [...out];
}

/** 主线的接口版本（plugin-api.ts 里的 PLUGIN_API）。 */
export function apiVersionOf(text) {
  const m = /export const PLUGIN_API = "(\d+\.\d+)"/.exec(text);
  if (!m) throw new Error("plugin-api.ts 里找不到 PLUGIN_API");
  return m[1];
}

/** 那个目录是不是 Cirra 的源码（有接口文件）。 */
export const isDeskpet = (dir) => existsSync(join(dir, SHARED, "plugin-api.ts"));

/**
 * 找 Cirra 的源码目录。明说的（--from，再不然 $CIRRA_DESKPET）不对就报错，不往下猜；
 * 都没说就试 root 旁边的 ../cirra-deskpet，再试上一层的 ../../cirra-deskpet（工具包放在 plugins/ 这类文件夹里时）。
 */
export function findDeskpet(root, { from, env } = {}) {
  const said = from ? ["--from", from] : env ? ["环境变量 CIRRA_DESKPET", env] : null;
  if (said) {
    const dir = resolve(said[1]);
    if (!isDeskpet(dir)) throw new Error(`${said[0]} 指的 ${dir} 里找不到 ${join(SHARED, "plugin-api.ts")}：要指着 cirra-deskpet 的主目录`);
    return dir;
  }
  const tried = [join(root, "..", "cirra-deskpet"), join(root, "..", "..", "cirra-deskpet")].map((d) => resolve(d));
  const found = tried.find(isDeskpet);
  if (!found) throw new Error(`找不到 cirra-deskpet（试过 ${tried.join("、")}）：用 --from <目录> 或环境变量 CIRRA_DESKPET 指给它`);
  return found;
}

function commitOf(from) {
  try {
    return execFileSync("git", ["-C", from, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

/** 复制。回 { commit, api }。 */
export function sync(root, from) {
  const missing = unlisted(from);
  if (missing.length) throw new Error(`接口引了 ${missing.join("、")}，sync-api 的 FILES 里没有：加进名单（新文件也写进 SINCE）再复制`);
  const commit = commitOf(from);
  const out = join(root, "api");
  mkdirSync(out, { recursive: true });
  let api = null;
  for (const name of FILES) {
    const src = join(from, SHARED, name);
    if (!existsSync(src) && SINCE[name] && api && older(api, SINCE[name])) {
      rmSync(join(out, name), { force: true });
      continue;
    }
    if (!existsSync(src)) throw new Error(`找不到 ${src}：--from 要指着 cirra-deskpet 的主目录`);
    const text = readFileSync(src, "utf8").replace(/\r\n/g, "\n");
    if (name === "plugin-api.ts") api = apiVersionOf(text);
    const head = [`${MARK} sidecar/src/shared/${name}，提交 ${commit}。`, `${MARK} 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。`].join("\n");
    writeFileSync(join(out, name), `${head}\n${text}`);
  }
  writeFileSync(join(out, "SOURCE.json"), `${JSON.stringify({ commit, api }, null, 2)}\n`);
  return { commit, api };
}

/** 比：这里的每个文件去掉头以后和那边的一样吗。回不一样的文件名（那边引了、名单里没有的也算）。 */
export function check(root, from) {
  return [...unlisted(from), ...FILES.filter((name) => {
    const here = join(root, "api", name);
    const there = join(from, SHARED, name);
    if (SINCE[name] && !existsSync(here) && !existsSync(there)) return false;
    if (!existsSync(here) || !existsSync(there)) return true;
    return bodyOf(readFileSync(here, "utf8")) !== bodyOf(readFileSync(there, "utf8"));
  })];
}

