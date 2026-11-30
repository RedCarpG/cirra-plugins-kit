// Cirra 设置里「可以安装」的列表：公开仓库 RedCarpG/cirra-plugins-dist 根目录的 index.json。
// cirra-plugins-kit 的 lib/dist.mjs（cirra-kit dist）生成它，Cirra 读它。不碰 node、不引用别的文件：Cirra 那边照这一份复制或照写。
//
// 规矩：两边都忽略不认识的字段（加字段不升 format）；改了已有字段的意思、删字段才升 format，Cirra 不认的 format 整份不用。
// 包放在 GitHub Release 里，一个插件的一个版本一个 tag（<id>-v<version>），发出去就不再改：内容变了必须升版本号。

/** index.json 的格式版本。 */
export const DIST_INDEX_FORMAT = 1;

/** 插件要的权限，原样从 plugin.json 抄过来（和 api/plugin-api.ts 的 PluginPermissions 一样），装之前给用户看。 */
export interface DistPermissions {
  network?: string[];
  programs?: string[];
  files?: string[];
  listen?: boolean;
  speaksElsewhere?: boolean;
  memory?: boolean;
  /** 以后接口新加的权限也原样带着：不认识的不能当没有，Cirra 照「有一项看不懂的权限」给用户看。 */
  [key: string]: unknown;
}

export interface DistPlugin {
  id: string;
  name: string;
  description: string;
  version: string;
  /** 「扩展 ▸ 插件」里的分组；plugin.json 没写就没有。 */
  group?: string;
  uses: string[];
  /** plugin.json 的 cirra.api：要的最低接口版本，"1.6" 这样。比 Cirra 新的不能装。 */
  api: string;
  permissions: DistPermissions;
  /** 要填的账号、密钥：只有名字（plugin.json accounts 的 label），装之前告诉用户要准备什么。 */
  accounts: { label: string }[];
  /** 包的字节数。 */
  size: number;
  /** 包的 SHA-256，64 位小写十六进制。下载完先对它，对不上不装。 */
  sha256: string;
  /** 包的下载地址（https）。 */
  url: string;
  /** plugin.json 的 official。现在只收 true 的；留着这个字段是以后可能有「非官方」的另一份列表。 */
  official: boolean;
  /** 小游戏（plugin.json 有 game）：true。主线游戏中心的「找新游戏」靠它认；不是小游戏的不写。 */
  game?: boolean;
  /** 这个插件以前用过的 id（plugin.json 的 migrate.ids，接口 1.48）。装着旧 id 的，Cirra 当成同一个插件的更新；列表里不再有旧 id 那一项。 */
  formerIds?: string[];
}

export interface DistIndex {
  format: typeof DIST_INDEX_FORMAT;
  /** 生成时间，ISO 8601（UTC）。 */
  generatedAt: string;
  /** 按 id 排好，一个 id 只有一项（最新的版本）。 */
  plugins: DistPlugin[];
}

const ID = /^[a-z][a-z0-9-]{1,39}$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const API = /^\d+\.\d+$/;
const SHA256 = /^[0-9a-f]{64}$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");

function checkPermissions(p: unknown, where: string, problems: string[]): void {
  if (!isObject(p)) {
    problems.push(`${where}.permissions 要是对象`);
    return;
  }
  for (const key of ["network", "programs", "files"] as const) {
    if (p[key] !== undefined && !isStringList(p[key])) problems.push(`${where}.permissions.${key} 要是字符串数组`);
  }
  for (const key of ["listen", "speaksElsewhere", "memory"] as const) {
    if (p[key] !== undefined && typeof p[key] !== "boolean") problems.push(`${where}.permissions.${key} 要是 true/false`);
  }
}

function checkPlugin(p: unknown, where: string, problems: string[]): void {
  if (!isObject(p)) {
    problems.push(`${where} 要是对象`);
    return;
  }
  const str = (key: string) => typeof p[key] === "string" && (p[key] as string).length > 0;
  if (typeof p.id !== "string" || !ID.test(p.id)) problems.push(`${where}.id 要是小写字母开头的小写字母、数字、短横线`);
  if (!str("name")) problems.push(`${where}.name 不能空`);
  if (typeof p.description !== "string") problems.push(`${where}.description 要是字符串`);
  if (typeof p.version !== "string" || !VERSION.test(p.version)) problems.push(`${where}.version 要像 1.0.0`);
  if (p.group !== undefined && !str("group")) problems.push(`${where}.group 写了就不能空`);
  if (!isStringList(p.uses)) problems.push(`${where}.uses 要是字符串数组`);
  if (typeof p.api !== "string" || !API.test(p.api)) problems.push(`${where}.api 要像 "1.6"`);
  checkPermissions(p.permissions, where, problems);
  if (!Array.isArray(p.accounts) || !p.accounts.every((a) => isObject(a) && typeof a.label === "string" && a.label.length > 0)) {
    problems.push(`${where}.accounts 要是 [{ label }]`);
  }
  if (!Number.isSafeInteger(p.size) || (p.size as number) <= 0) problems.push(`${where}.size 要是正整数`);
  if (typeof p.sha256 !== "string" || !SHA256.test(p.sha256)) problems.push(`${where}.sha256 要是 64 位小写十六进制`);
  if (typeof p.url !== "string" || !/^https:\/\/[^\s]+$/.test(p.url)) problems.push(`${where}.url 要是 https 地址`);
  if (typeof p.official !== "boolean") problems.push(`${where}.official 要是 true/false`);
  if (p.game !== undefined && typeof p.game !== "boolean") problems.push(`${where}.game 写了要是 true/false`);
  if (p.formerIds !== undefined && (!isStringList(p.formerIds) || p.formerIds.some((x) => !ID.test(x) || x === p.id))) {
    problems.push(`${where}.formerIds 写了要是别的插件 id`);
  }
}

/** 查一份 index.json（已经 JSON.parse 过）。回问题列表，空的就是好的。不认识的字段不算问题。 */
export function checkDistIndex(index: unknown): string[] {
  const problems: string[] = [];
  if (!isObject(index)) return ["index.json 要是对象"];
  if (index.format !== DIST_INDEX_FORMAT) return [`format 是 ${String(index.format)}，这里只认 ${DIST_INDEX_FORMAT}`];
  if (typeof index.generatedAt !== "string" || Number.isNaN(Date.parse(index.generatedAt))) problems.push("generatedAt 要是 ISO 时间");
  if (!Array.isArray(index.plugins)) {
    problems.push("plugins 要是数组");
    return problems;
  }
  const seen = new Set<string>();
  index.plugins.forEach((p, i) => {
    const where = `plugins[${i}]`;
    checkPlugin(p, where, problems);
    if (isObject(p) && typeof p.id === "string") {
      if (seen.has(p.id)) problems.push(`${where}.id ${p.id} 重复了`);
      seen.add(p.id);
    }
  });
  // 旧 id 已经换成新 id 了，旧的那一项不能还在列表里
  index.plugins.forEach((p, i) => {
    if (!isObject(p) || !isStringList(p.formerIds)) return;
    for (const old of p.formerIds) if (seen.has(old)) problems.push(`plugins[${i}].formerIds 的 ${old} 还在列表里`);
  });
  return problems;
}

/** 查过再用：不对就抛错，错误信息里列出所有问题。 */
export function parseDistIndex(text: string): DistIndex {
  const index: unknown = JSON.parse(text);
  const problems = checkDistIndex(index);
  if (problems.length) throw new Error(`index.json 不对：${problems.join("；")}`);
  return index as DistIndex;
}
