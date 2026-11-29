// 平衡门槛的 vitest 配置（npm run test:balance）：游戏仓库的 vitest.balance.config.ts 写一行
// `export { default } from "cirra-plugins-kit/vitest-balance";`。只跑 test/balance/ 里的整局模拟，默认测试和 CI 不跑它（见 vitest.mjs）。

import { cirraBalanceTest } from "./vitest.mjs";

export default { test: cirraBalanceTest() };
