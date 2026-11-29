// 工具包自己的测试（test/）。游戏仓库用的是 config/vitest.mjs（cirra-plugins-kit/vitest）。
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    exclude: [...configDefaults.exclude],
  },
});
