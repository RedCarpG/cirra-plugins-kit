// 把插件编成 Cirra 能直接加载的样子：dist/<id>/plugin.json + 一个 index.mjs（依赖都打进去，装插件不用 npm install）。
// 单插件仓库（根目录有 plugin.json）和多插件仓库（plugins/<id>/）都行，见 layout.mjs。
// Cirra 开发时从 dist/ 读（cirra-deskpet 的 sidecar/local.json 的 "pluginDirs" 写上这个仓库的 dist 目录）。
//
//   cirra-kit build              全部编一遍
//   cirra-kit build <id>...      只编这几个
//   cirra-kit build --watch      改了就重编；编好后在 Cirra「扩展 ▸ 功能」里点那个插件的「重新加载」
//
// 从 cirra-plugins 的 scripts/build.mjs 搬来（2026-11-20），编法没改：同一份代码编出来一样，只有路径注释随仓库布局变。

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { apiFile, pluginDirs, pluginsOf } from "./layout.mjs";
import { apiVersionOf } from "./sync-api.mjs";

export { pluginDirs };

/** 跟着 plugin.json 一起放进 dist 的（有才放）。 */
const EXTRA = ["README.md", "CHANGELOG.md", "LICENSE", "skills", "assets", "web"];
const ENTRIES = ["src/index.ts", "src/index.mts", "src/index.mjs", "index.mjs"];
const ID = /^[a-z][a-z0-9-]{1,39}$/;

const parseApi = (v) => {
  const m = /^(\d+)\.(\d+)$/.exec(String(v ?? ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
};

/**
 * 编之前先查一遍 plugin.json（Cirra 加载时还会再查一遍，这里早点发现）。回问题列表。
 * folder 是 null（单插件仓库）就不比文件夹名。
 */
export function checkManifest(folder, manifest, api) {
  const problems = [];
  if (folder !== null && manifest.id !== folder) problems.push(`id 要和文件夹名一样（${folder}）`);
  if (!ID.test(String(manifest.id ?? ""))) problems.push("id 要是小写字母开头的小写字母、数字、短横线");
  if (!manifest.name) problems.push("缺 name");
  if (!/^\d+\.\d+\.\d+/.test(String(manifest.version ?? ""))) problems.push("version 要像 1.0.0");
  const want = parseApi(manifest.cirra?.api);
  const have = parseApi(api);
  if (!want) problems.push('cirra.api 要像 "1.0"');
  else if (have && (want[0] !== have[0] || want[1] > have[1])) problems.push(`cirra.api ${manifest.cirra.api} 和工具包 api/ 里的接口 ${api} 对不上（升 cirra-plugin-kit 拿新的接口，或者改低）`);
  if (manifest.main && !/^[\w.-]+\.mjs$/.test(manifest.main)) problems.push("main 要是一个 .mjs 文件名");
  if (manifest.uninstall !== undefined && !/^[\w.-]+\.mjs$/.test(manifest.uninstall)) problems.push("uninstall 要是插件文件夹里的一个 .mjs 文件名");
  return problems;
}

function entryOf(dir) {
  const hit = ENTRIES.find((e) => existsSync(join(dir, e)));
  if (!hit) throw new Error(`${dir} 里没有入口（${ENTRIES.join("、")}）`);
  return join(dir, hit);
}

function esbuildOptions(root, plugin, manifest) {
  return {
    // 包里的路径注释照仓库根写，不随当前目录变（同样的代码在哪编都一样，sha256 才对得上）
    absWorkingDir: root,
    entryPoints: [entryOf(plugin.dir)],
    outfile: join(root, "dist", plugin.id, manifest.main ?? "index.mjs"),
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    sourcemap: "linked",
    // 打进去的依赖里有 CommonJS 的 require：ESM 里没有，补一个
    banner: { js: "import { createRequire as __cirraRequire } from 'node:module'; const require = __cirraRequire(import.meta.url);" },
    logLevel: "warning",
  };
}

function copyExtras(root, plugin) {
  const src = plugin.dir;
  const out = join(root, "dist", plugin.id);
  const manifest = JSON.parse(readFileSync(join(src, "plugin.json"), "utf8"));
  writeFileSync(join(out, "plugin.json"), readFileSync(join(src, "plugin.json")));
  // 卸载 Cirra 时跑的脚本（接口 1.7 的 uninstall）：原样放进去，不打包（卸载程序用安装目录的 node 直接跑它）
  const extra = typeof manifest.uninstall === "string" ? [...EXTRA, manifest.uninstall] : EXTRA;
  for (const name of extra) if (existsSync(join(src, name))) cpSync(join(src, name), join(out, name), { recursive: true });
}

/** 工具包里那份接口的版本（plugin-api.ts 的 PLUGIN_API）。 */
export const kitApiVersion = () => apiVersionOf(readFileSync(apiFile(), "utf8"));

function prepare(root, only) {
  const api = kitApiVersion();
  const all = pluginsOf(root);
  const ids = all.map((p) => p.id);
  const unknown = only.filter((id) => !ids.includes(id));
  if (unknown.length) throw new Error(`这个仓库里没有：${unknown.join("、")}`);
  const chosen = only.length ? all.filter((p) => only.includes(p.id)) : all;
  return chosen.map((plugin) => {
    const manifest = JSON.parse(readFileSync(join(plugin.dir, "plugin.json"), "utf8"));
    const problems = checkManifest(plugin.folder, manifest, api);
    if (problems.length) throw new Error(`${plugin.id || "plugin.json"}/plugin.json：${problems.join("；")}`);
    return { plugin, manifest };
  });
}

/** 编一遍。回编好的 [{ id, version, dir }]。 */
export async function buildAll(root, only = []) {
  const { build } = await import("esbuild");
  const out = [];
  for (const { plugin, manifest } of prepare(root, only)) {
    const dir = join(root, "dist", plugin.id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await build(esbuildOptions(root, plugin, manifest));
    copyExtras(root, plugin);
    out.push({ id: plugin.id, version: manifest.version, dir });
  }
  return out;
}

/** 改了就重编（plugin.json、README 这些改了要重新跑一次）。 */
export async function watchAll(root, only = []) {
  const { context } = await import("esbuild");
  for (const { plugin, manifest } of prepare(root, only)) {
    mkdirSync(join(root, "dist", plugin.id), { recursive: true });
    copyExtras(root, plugin);
    const ctx = await context({
      ...esbuildOptions(root, plugin, manifest),
      plugins: [{ name: "say", setup: (b) => b.onEnd((r) => console.log(`${new Date().toLocaleTimeString()} ${plugin.id}：${r.errors.length ? `${r.errors.length} 个错` : "编好了，在 Cirra 里点「重新加载」"}`)) }],
    });
    await ctx.watch();
  }
}
