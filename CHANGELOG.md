# 更新记录

| 版本 | 日期 | 改了什么 |
| --- | --- | --- |
| 0.10.1 | 2026-12-01 | `cirra-kit check-api`、`sync-api`：不写 `--from` 时除了旁边的 `../cirra-deskpet`，也找上一层的 `../../cirra-deskpet`；`--from`、`CIRRA_DESKPET` 指的目录不对，或哪儿都找不到，直接说找不到（以前 `check-api` 会把每个接口文件都报成「不一样」）。插件仓库不用改代码 |
| 0.10.0 | 2026-11-30 | 接口 1.48 → **1.50**，跟主线的号（补记：1.49 设置描述的 `effect`；主线把 `migrate.ids` 记在 1.50）。`settings-schema.ts`、`plugin-api.ts`、`plugin-games.ts` 有改动，别的接口文件只换了文件头里的提交号 |
| 0.9.0 | 2026-11-30 | 接口 1.47 → **1.48**：`plugin.json` 的 `migrate.ids` 写这个插件以前用过的 id，Cirra 启动时把旧 id 名下的数据搬到新 id，从列表装的旧 id 当成同一个插件更新（只改了 `plugin-api.ts`）。`cirra-kit dist`：`index.json` 每一项多一个可选的 `formerIds`（照抄 `migrate.ids`），旧 id 那一项从列表里拿掉；`migrate.ids` 写了这个仓库里另一个插件的 id 就不发；`checkDistIndex` 查 `formerIds`。插件仓库：要改 id 的，`plugin.json` 改 `id`、写 `"migrate": { "ids": ["<旧 id>"] }`、`cirra.api` 升到 1.48；别的插件不用改 |
| 0.8.1 | 2026-11-29 | `cirra-kit scan --links`：链到这个仓库自己（`origin`）的不算，还没公开时也一样。插件仓库不用改代码 |
| 0.8.0 | 2026-11-29 | `cirra-kit scan`：`package.json` 的 `cirraScan.skip` 列不公开的文件、文件夹，不查；测试里常用的占位用户名（`me`、`u`、`runner`……）不算个人路径，`git@github.com`、`icon@2x.png` 不算邮箱；报出来的字遮掉用户名、邮箱前缀和密钥本体。发布包查个人路径用同一套占位名。插件仓库不用改代码 |
| 0.7.0 | 2026-11-29 | 加 `cirra-kit scan [--links]`（`lib/scan.mjs`）：查仓库里有没有个人路径、密钥、邮箱、开发记录的口气、私人的字，`--links` 再查链到的 GitHub 仓库外人打不打得开；这个仓库的 CI 每次都跑。发布包查个人路径时，带盘符的 Windows 路径不再同时算成一处 macOS 路径。插件仓库不用改代码，想用就在 CI 里加一步 `npx cirra-kit scan --links` |
| 0.6.0 | 2026-11-29 | 接口 1.46 → **1.47**（设置描述 `settings-schema.ts` 加了几样，插件接口 `plugin-api.ts`、`plugin-games.ts` 只改说明）。新文件 `plugin-api-sky.ts`；`sync-api`、`check-api` 会查接口引了名单里没有的文件（这次漏过 `plugin-api-sky.ts`，比的时候还说一样）。发布的默认仓库改成 GitHub 上现在的名字 `RedCarpG/cirra-plugins-dist`（Cirra 本体同时改了认的下载地址）。加 MIT 许可；README 改成给外面的人看的，更新记录挪到这里。新插件、新游戏的模板里去掉了只在某个仓库才有的规矩。**改名**：仓库和包名从 `cirra-plugin-kit` 改成 `cirra-plugins-kit`。插件仓库要改：`package.json` 的依赖写成 `"cirra-plugins-kit": "github:RedCarpG/cirra-plugins-kit#v0.6.0"`；代码、`tsconfig.json`、`vitest*.config.ts` 里的 `cirra-plugin-kit/…` 全部换成 `cirra-plugins-kit/…`；然后 `npm install`、`typecheck`、`test`、`build`。还钉着旧版本的不用急，旧地址 GitHub 会跳到新仓库 |
| 0.5.0 | 2026-11-28 | 接口 1.41 → **1.46**：1.42 设置按钮做完交回 `note`、1.43 通知链接能开插件自己的小窗、1.44 长音频转文字 `cirra.voice.transcribe`（`PluginAudio`、`voice` 挪进新文件 `plugin-api-voice.ts`）、1.45 拖来的链接交给插件读（`contributes.linkReaders`、`cirra.links.onRead`，新文件 `plugin-api-links.ts`）、1.46 小窗大小上限 1200 × 900 → **2560 × 1600**（`PLUGIN_WINDOW_MAX_WIDTH` / `_HEIGHT`，开窗时再夹进屏幕工作区）。插件仓库：`plugin.json` 小窗写到 1200 × 900 以上的把 `cirra.api` 升到 1.46（老 Cirra 会夹回 1200 × 900）；测试里 `satisfies CirraHost` 的假 cirra 要补 `voice`、`links` 里新加的方法 |
| 0.4.0 | 2026-11-28 | 接口 1.40 → **1.41**：新文件 `plugin-api-window.ts`，类型 `CirraPageWindow`（小窗页面的 `cirra.maximize()`、`maximized()`、`onMaximize(fn)`、`minimize()`，只有 `window.js` 给，插件后台的 `CirraHost` 没变），`plugin-api.ts` 里 `export *` 出来。插件仓库：用这几个方法的把 `plugin.json` 的 `cirra.api` 升到 1.41，用前看 `typeof cirra.maximize === "function"` |
| 0.3.0 | 2026-11-28 | 接口仍是 1.40：`PluginWindowSpec` 加可选的 `maximizable?: boolean`（双击 `cirra.drag` 那块铺满工作区，再双击回原样，要 `resizable: true`）。插件仓库不用改代码，想用就在 `plugin.json` 的窗口里写 `"maximizable": true` |
| 0.2.0 | 2026-11-22 | 加 `cirra-kit playcheck`（`lib/playcheck.mjs`）：截图时顺便量字号、对比度、交叠、伸出窗口、页面报错、NaN。插件仓库不用改代码 |
| 0.1.1 | 2026-11-20 | 接口仍是 1.40，`plugin-api-character.ts` 的 `accent` 说明改成「你给人物单独挑的颜色优先」，只改注释 |
| 0.1.0 | 2026-11-20 | 第一版：插件接口（1.40）、`cirra-kit` 命令行、共用 tsconfig 和 vitest 配置、两项检查、模板。`dist` 只动本仓库的条目，加 `--remove` |
