平衡门槛（整局模拟，看通关率、倒下几局这类）放这里，单独一套：
  npm run test:balance        （cirra-plugins-kit/vitest-balance）
默认的 npm test 和 CI 不跑这个文件夹（cirra-plugins-kit/vitest 排除了 test/balance/**）。
先把内容做出来，调平衡时再往里加 *.balance.test.ts；默认测试（test/ 下其它）必须一直全绿。
