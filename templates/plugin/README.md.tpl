# {{name}}（{{id}}）

（给用户看的说明：这个插件能干什么、怎么用、要填什么。操作步骤照 `docs/wording.md` 写。）

- 权限：见 `plugin.json` 的 `permissions`（联网的地址、起的程序、改的文件、开的端口、替她说话；照实写，打开前会给用户看）。
- 设置：（在【扩展 ▸ 功能】里点「打开…」；要账号、key 的写进 `plugin.json` 的 `accounts`，值用 `cirra.secrets`）。

## 开发

- 入口 `src/index.ts` 只接线；规则放 `src/logic.ts` 这类纯函数文件，测试在 `test/`。
- `npm run build -- {{id}}`，然后在 Cirra「扩展 ▸ 功能」里点「重新加载」；`npx vitest run plugins/{{id}}`。
- 插件之间不互相 import，只经 `cirra.*`；插件 id（`{{id}}`）定了不改。
