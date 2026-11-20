// 每个插件都该过的两项检查，游戏仓库在自己的测试里调（import { pictureProblems, placeNameProblems } from "cirra-plugin-kit/checks"）：
//
// 1. 图标、封面（plugin.json 的 icon、game.cover；主线接口 1.36）：文件在、在 web/ 里、不超大小、图标正方形、封面 16:9，
//    coverPixelated 只能是 true/false 并且要有封面。规矩照 api/plugin-api-theme.ts（只在主线改）。主线那边写错了只是丢掉这一项、
//    记一句警告，不会报错：所以在这里卡住。
// 2. 插件写的「大类 ▸ 小类」（【大类 ▸ 小类】也算）都要是 Cirra 设置窗口里现在有的地方（cirra-deskpet docs/settings-subpages.md）。
//    2026-11-10、11-14 设置窗口改过两次，插件里还写着【通知与提醒】【Cirra ▸ 台词】【扩展 ▸ 邮件】，叫人去找不存在的页。
//    下面这张表照 cirra-deskpet 的 src/settings-window/categories.ts：那边加了、改了小类，这里跟着改、升工具包版本。注释不算。
//
// 从 cirra-plugins 的 scripts/pictures.test.ts、scripts/place-names.test.ts 搬来（2026-11-20），规则没改，改成对一个插件文件夹查、回问题列表。

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { PLUGIN_COVER_MAX, PLUGIN_ICON_MAX, PLUGIN_PICTURE_FILE } from "../api/plugin-api-theme.js";

/** 图的宽高：PNG 读 IHDR，SVG 读 viewBox（没有就读 width、height），WebP 读 VP8 / VP8L / VP8X 头。读不出来回 null。 */
export function pictureSize(file: string, data: Buffer): { w: number; h: number } | null {
  if (file.endsWith(".png")) {
    if (data.length < 24 || !data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return null;
    if (data.toString("ascii", 12, 16) !== "IHDR") return null;
    return { w: data.readUInt32BE(16), h: data.readUInt32BE(20) };
  }
  if (file.endsWith(".svg")) {
    const tag = /<svg\b[^>]*>/.exec(data.toString("utf8"))?.[0];
    if (!tag) return null;
    const box = /\bviewBox\s*=\s*"([^"]+)"/.exec(tag)?.[1]?.trim().split(/[\s,]+/).map(Number);
    if (box?.length === 4 && box.every(Number.isFinite)) return { w: box[2]!, h: box[3]! };
    const w = Number(/\bwidth\s*=\s*"([\d.]+)"/.exec(tag)?.[1]);
    const h = Number(/\bheight\s*=\s*"([\d.]+)"/.exec(tag)?.[1]);
    return w > 0 && h > 0 ? { w, h } : null;
  }
  if (file.endsWith(".webp")) {
    if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WEBP") return null;
    const kind = data.toString("ascii", 12, 16);
    if (kind === "VP8X") return { w: data.readUIntLE(24, 3) + 1, h: data.readUIntLE(27, 3) + 1 };
    if (kind === "VP8 ") return { w: data.readUInt16LE(26) & 0x3fff, h: data.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") {
      const b = data.readUInt32LE(21);
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

/** 插件文件夹（有 plugin.json 的那个）里图标、封面的问题。空的就是好的。 */
export function pictureProblems(pluginDir: string): string[] {
  const m = JSON.parse(readFileSync(join(pluginDir, "plugin.json"), "utf8"));
  const pictures: { what: "icon" | "cover"; file: unknown }[] = [];
  if (m.icon !== undefined) pictures.push({ what: "icon", file: m.icon });
  if (m.game?.cover !== undefined) pictures.push({ what: "cover", file: m.game.cover });
  const problems: string[] = [];
  for (const { what, file } of pictures) {
    if (typeof file !== "string" || !PLUGIN_PICTURE_FILE.test(file)) {
      problems.push(`${what}：${String(file)} 要是 web/ 里的 png、svg、webp，不能有 ..`);
      continue;
    }
    const path = join(pluginDir, file);
    if (!existsSync(path)) {
      problems.push(`${what}：${file} 不在`);
      continue;
    }
    const max = what === "icon" ? PLUGIN_ICON_MAX : PLUGIN_COVER_MAX;
    const bytes = statSync(path).size;
    if (bytes > max) problems.push(`${what}：${file} 有 ${bytes} 字节，最多 ${max}`);
    const size = pictureSize(file, readFileSync(path));
    if (!size) {
      problems.push(`${what}：${file} 读不出宽高`);
      continue;
    }
    if (what === "icon" && size.w !== size.h) problems.push(`icon：${file} 要正方形（现在 ${size.w}×${size.h}）`);
    if (what === "cover" && Math.abs(size.w / size.h - 16 / 9) >= 0.01) problems.push(`cover：${file} 要 16:9（现在 ${size.w}×${size.h}）`);
  }
  if (m.game?.coverPixelated !== undefined) {
    if (typeof m.game.coverPixelated !== "boolean") problems.push("game.coverPixelated 要是 true/false");
    if (m.game.cover === undefined) problems.push("game.coverPixelated 要和 game.cover 一起写");
  }
  return problems;
}

/** Cirra 设置窗口里现在有的「大类 ▸ 小类」。插件自己的详细页写「扩展 ▸ 插件 ▸ <插件名>」。 */
export const SETTINGS_PAGES: Record<string, string[]> = {
  她: ["形象", "声音", "念法", "台词", "她在桌面上", "3D 光照", "3D 滤镜"],
  聊天: ["和谁聊", "按住说话", "笔记文件夹", "记忆", "她的工具（MCP）"],
  提醒: ["免打扰", "提醒方式", "我的提醒", "待办和小结", "专注", "通知记录"],
  日常: ["早上和天气", "剪贴板和拖放", "在放什么", "音乐柱子", "节拍", "电脑状态"],
  扩展: ["人物和声音", "插件", "小游戏", "技能", "连接的账号", "工作台"],
  应用: ["外观", "菜单里的快捷", "占用空间", "关于"],
  开发者: ["日志", "试说一句", "插件运行情况", "调试", "节拍窗口", "素材预览"],
};
/** 以前的大类：写了一定是错的。 */
const OLD = ["Cirra", "小工具", "联动", "通用", "通知", "扩展包"];
const PATH = /[「【]([^「」【】▸\n]+?) ▸ ([^「」【】▸\n]+?)(?: ▸ [^「」【】\n]*)?[」】]/g;

/** 一段文字里写错的设置位置（注释行不算）。file 只用来写进问题里。 */
export function badPlaceNames(text: string, file: string): string[] {
  const bad: string[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue;
    for (const m of line.matchAll(PATH)) {
      const head = m[1]!.trim();
      const view = m[2]!.trim();
      if (!(head in SETTINGS_PAGES) && !OLD.includes(head)) continue;
      if (!SETTINGS_PAGES[head]?.includes(view)) bad.push(`${file}：「${head} ▸ ${view}」`);
    }
  }
  return bad;
}

/** 要查的文件：.ts（测试除外）和 plugin.json；跳过 node_modules、test，还有 dist、packages 这些编出来的。 */
function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (["node_modules", "test", "dist", "packages", ".git"].includes(name)) continue;
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if ((p.endsWith(".ts") && !p.endsWith(".test.ts")) || name === "plugin.json") out.push(p);
  }
  return out;
}

/** 插件文件夹里代码和 plugin.json 写错的设置位置。空的就是好的。 */
export function placeNameProblems(pluginDir: string): string[] {
  return sourceFiles(pluginDir).flatMap((f) => badPlaceNames(readFileSync(f, "utf8"), relative(pluginDir, f).split("\\").join("/")));
}
