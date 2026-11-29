// 共用的 vitest 配置：游戏仓库的 vitest.config.ts 写一行 `export { default } from "cirra-plugins-kit/vitest";`。
// 要加自己的东西：import { cirraTest } from "cirra-plugins-kit/vitest"，再 { test: { ...cirraTest(), 自己的 } }。
//
// 跑哪些：单插件仓库（根目录有 plugin.json）是 test/**/*.test.ts，多插件仓库是 plugins/*/test/**/*.test.ts。
// 平衡门槛（test/balance/，方寸远征 0.38.1 起）：整局模拟看通关、倒下几局，调平衡时才跑（cirra-plugins-kit/vitest-balance），默认和 CI 不跑。
// 先不管平衡：平衡门槛放 test/balance/，默认和 CI 不跑。
//
// 不 import "vitest/config"：这个文件在 node_modules/cirra-plugins-kit 里，从这里找 vitest 不一定找得到；配置就是个普通对象。

import { existsSync } from "node:fs";
import { join } from "node:path";

/** 单插件仓库测试文件的前缀是 ""，多插件仓库是 "plugins/*\/"。 */
const prefixOf = (root) => (existsSync(join(root, "plugin.json")) ? "" : "plugins/*/");

/** vitest 默认排除的那几样（configDefaults.exclude），加上编出来的 dist/、packages/。 */
const DEFAULT_EXCLUDE = ["**/node_modules/**", "**/.git/**", "**/dist/**", "**/packages/**"];

/** test 一段：默认测试（平衡门槛除外）。root 默认是当前目录（npm run 在仓库根跑）。 */
export function cirraTest(root = process.cwd()) {
  const p = prefixOf(root);
  return {
    include: [`${p}test/**/*.test.ts`],
    exclude: [...DEFAULT_EXCLUDE, `${p}test/balance/**`],
    // 接口（cirra-plugins-kit/api）是 .ts：让 vitest 转一遍，别交给 Node 直接加载
    server: { deps: { inline: ["cirra-plugins-kit"] } },
  };
}

/** test 一段：只跑平衡门槛。 */
export function cirraBalanceTest(root = process.cwd()) {
  const p = prefixOf(root);
  return {
    include: [`${p}test/balance/**/*.test.ts`],
    exclude: DEFAULT_EXCLUDE,
    server: { deps: { inline: ["cirra-plugins-kit"] } },
  };
}

export default { test: cirraTest() };
