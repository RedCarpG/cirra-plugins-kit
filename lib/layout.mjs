// 一个仓库里有哪些插件。两种布局：
//   单插件仓库：根目录就有 plugin.json（游戏仓库，比如 cirra-game-desk-warrior）
//   多插件仓库：plugins/<id>/plugin.json（npm workspaces，比如 cirra-plugins）
// 根目录有 plugin.json 就当单插件仓库，不再看 plugins/。

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** 工具包自己的目录（api/、templates/ 在这里）。 */
export const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** 工具包的包名：游戏代码 import "cirra-plugin-kit/api"。 */
export const KIT_NAME = "cirra-plugin-kit";

/** 工具包里那份主线接口（api/plugin-api.ts）的文字。 */
export const apiFile = (name = "plugin-api.ts") => join(KIT, "api", name);

/** "single"（根目录有 plugin.json）或 "workspace"。 */
export const layoutOf = (root) => (existsSync(join(root, "plugin.json")) ? "single" : "workspace");

/**
 * 仓库里的插件：[{ id, dir, folder }]，按 id 排。
 * 单插件仓库的 id 取 plugin.json 的 id（读不出就是空串，build 的检查会报），folder 是 null（不比文件夹名）。
 */
export function pluginsOf(root) {
  if (layoutOf(root) === "single") {
    let id = "";
    try {
      id = String(JSON.parse(readFileSync(join(root, "plugin.json"), "utf8")).id ?? "");
    } catch {
      // build 的检查会报 plugin.json 坏了
    }
    return [{ id, dir: root, folder: null }];
  }
  const dir = join(root, "plugins");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, "plugin.json")))
    .map((d) => ({ id: d.name, dir: join(dir, d.name), folder: d.name }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** 只要 id（和 cirra-plugins 原来的 pluginDirs 一样）。 */
export const pluginDirs = (root) => pluginsOf(root).map((p) => p.id);
