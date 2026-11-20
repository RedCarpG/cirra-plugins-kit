# {{name}}（{{id}}，小游戏）

（给用户看的说明：怎么玩、一局多久、记什么成绩。操作步骤照 `docs/wording.md` 写。）

- 在【扩展 ▸ 小游戏】里开一局、看成绩；默认关着，在【扩展 ▸ 功能】里点「打开…」。
- 权限：见 `plugin.json` 的 `permissions`（照实写）。

## plugin.json 的 `game` 段怎么填

- `stage`：`"window"`（单独一个小窗，像棋枰）、`"overlay"`（透明的桌面层，铺在桌面上，像方寸远征，窗口 `layer: "overlay"`）、`"wallpaper"`。`window` 是 `contributes.windows` 里那个小窗的 id。
- `minutes`（列表里写的一局多久）、`tags`（最多 4 个、每个最多 8 字，聊天里「来一盘……」按它找）、`cover`（`web/` 里 16:9 的图）。
- 可选：`dock`（游戏中心详情页底部钉一块网页，`{ "file": "web/town.html", "height": 176 }`，插件那边窗口名叫 `dock`）、`talk`（让她用模型说话，要 `permissions.talk`）、`breakRound`（休息提醒里多一个「玩一局」）、`coverPixelated`。
- 写了的图标、封面会被工具包的 `cirra-plugin-kit/checks`（`pictureProblems`）查：文件在 `web/` 里、图标正方形、封面 16:9、不超大小。
- 所有字段的定义在工具包 cirra-plugin-kit 的 `api/plugin-games.ts`（只在主线改，这里不许手改）。

## 开发

- 入口 `src/index.ts` 只接线；规则放 `src/rules.ts` 这类纯函数文件，测试在 `test/`；页面在 `web/`。
- `npm run build -- {{id}}`，然后在 Cirra「扩展 ▸ 功能」里点「重新加载」；`npx vitest run plugins/{{id}}`。
- 设计、决定在 `docs/`（现状页 `docs/README.md`、已定决定 `docs/decisions.md`）；干活的专属规矩在 `CLAUDE.md`。
- 插件之间不互相 import，只经 `cirra.*`；插件 id（`{{id}}`）定了不改。
