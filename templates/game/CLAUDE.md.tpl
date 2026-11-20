# {{name}}（{{id}}）专属规矩

碰这个文件夹的文件时才加载。通用规矩在根目录 `CLAUDE.md`，找文件查 `docs/code-map.md`。**先读 `plugins/{{id}}/docs/README.md`（现状页）。**以 Git 为准。

## 必须守的

- **插件之间不互相 import**，只经 `cirra.*`（凭证、事迹按插件 id 认）；**插件 id（`{{id}}`）定了不改**，存档按 id 存。
- **本地只跑这个游戏的测试**：`npx vitest run plugins/{{id}}`，加 `npm run typecheck`；完整的交给 CI。
- **`web/main.js` 只接线**：状态放它的共享对象上，新逻辑新开一块 `web/wire-<名>.js`，规则放纯文件、测试直接引。别把逻辑堆回 `main.js`。
- `src/index.ts` 只接线；规则放纯函数文件（`src/rules.ts` 这类）。
- 代码里不写 API key、token；要账号的写 `plugin.json` 的 `accounts`，值用 `cirra.secrets`。数据只写 `cirra.data.path()`。
- `plugin.json` 的 `permissions` 照实写，权限变了用户要再同意一次。
- 推之前：`git fetch`，看 `origin/DEV` 上这个游戏的版本号有没有被别的分支占了（`plugin.json`、`CHANGELOG.md`），再把 `origin/DEV` 合进来（merge，不 rebase）。

## 按需删（用不上的整条删掉）

- **新界面字一律重切字体子集**，不改文案绕开缺字（有自带字体的游戏才要：给字体写好切的步骤，加一个「每个字都在」的测试）。
- **花钱、加东西都走后台记账**（后台一个 `apply` / `delta` / `rev` 的文件），页面不直接改存档。
- **先不管平衡**：平衡门槛在 `test/balance/`，`npm run test:balance`，默认和 CI 不跑；默认测试必须全绿，逐局对比碰到了就重记、写清原因。
- **别人的素材不进 git**：只在本机导入（`plugin.json` 的 `assets`），截图、封面只用自带的占位图。
- **只改结构不改行为时**（拆文件那类）：把改前改后的演示页逐像素比。
- **不在云端下载或运行第三方程序**；要用的写进 `permissions.programs`，spawn 不走 shell，出错退回自带实现。
- 新测试不用真时钟；页面测试装了假时钟要 `pauseAt()`。
- 版本号取下一个空号（并行会话会撞号，后合的取合并时的下一个空号），写进 `CHANGELOG.md`。

## 做什么读哪篇

| 做什么 | 读 |
| --- | --- |
| 现状、版本、等用户定的 | `plugins/{{id}}/docs/README.md` |
| 已定的决定、报哪些事迹、发哪些凭证、认哪些凭证 | `plugins/{{id}}/docs/decisions.md` |
| （加一行：做什么 → 读哪篇） | |
| 界面文字怎么写 | 仓库 `docs/wording.md` |
| 哪个文件管什么 | 仓库 `docs/code-map.md` |
