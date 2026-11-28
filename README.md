# cirra-plugin-kit

Cirra（桌宠，主线 `RedCarpG/cirra-deskpet`）插件仓库共用的工具：主线插件接口的副本、编译打包发布的命令行、共用的 TypeScript 和 vitest 配置、每个插件都该过的两项检查。

游戏各自一个仓库（方寸远征 `cirra-game-desk-warrior`、棋枰 `cirra-game-qiping`），其它插件还在 `cirra-plugins`。它们都依赖这个仓库的某个**标签版本**：工具改了，哪个仓库想跟再升，不会被别人的改动拖着走。

## 里面有什么

| 东西 | 在哪 | 怎么用 |
| --- | --- | --- |
| 主线插件接口的副本 | `api/`（加 `SOURCE.json` 记着从主线哪个提交来的） | `import type { CirraHost } from "cirra-plugin-kit/api"`；别的文件 `cirra-plugin-kit/api/plugin-games` 这样写 |
| 命令行 `cirra-kit` | `bin/cirra-kit.mjs`，实现在 `lib/` | `build`、`dev`、`pack`、`dist`、`new`、`sync-api`、`check-api`、`version`、`playcheck`，见下 |
| 截图时顺便查（字号、对比度、交叠、报错） | `lib/playcheck.mjs` | `cirra-kit playcheck -- <截图脚本>`，见「截图时顺便查」 |
| 共用的 tsconfig | `tsconfig.base.json` | `"extends": "cirra-plugin-kit/tsconfig.json"` |
| 共用的 vitest 配置 | `config/vitest.mjs`、`config/vitest-balance.mjs` | `export { default } from "cirra-plugin-kit/vitest"` |
| 两项检查 | `lib/checks.ts` | `pictureProblems`（图标、封面）、`placeNameProblems`（写的「大类 ▸ 小类」设置位置），游戏在自己的测试里调 |
| `index.json` 的格式 | `lib/dist-index.ts` | `cirra-plugin-kit/dist-index`；`dist` 用它 |
| 新插件模板 | `templates/` | `cirra-kit new plugin\|game <id>`（只在多插件仓库里） |

命令行认两种仓库，根目录有 `plugin.json` 的是**单插件仓库**（游戏仓库），否则是**多插件仓库**（`plugins/<id>/plugin.json`，`cirra-plugins`）。都在仓库根目录跑，产物都在根目录的 `dist/<id>/`、`packages/`。

```
cirra-kit build [<id>...]          编到 dist/<id>/（plugin.json + 打包好的 index.mjs + README/CHANGELOG/web/…）
cirra-kit build --watch [<id>...]  改了就重编（dev 一样）
cirra-kit pack [<id>...]           打成 packages/<id>-<版本>.cirraplugin（zip，不带 .map）
cirra-kit dist --out <目录> [--only a,b] [--remove x,y] [--repo o/name]   发布准备，见「发布」
cirra-kit new plugin|game <id> [--name 中文名]                            多插件仓库里起一个新插件
cirra-kit check-api [--from <cirra-deskpet>]   工具包的 api/ 和主线一样不一样（默认比 ../cirra-deskpet）
cirra-kit sync-api [--from <cirra-deskpet>]    从主线复制接口（只在这个仓库里跑）
cirra-kit version                              工具包版本、接口版本
cirra-kit playcheck [--out 目录] [--min-px 12] [--min-contrast 3] [--state 表达式] -- <截图脚本> [参数…]
                                               跑截图脚本，每截一张就量一遍，见「截图时顺便查」
```

## 在游戏仓库里用

`package.json`：

```json
{
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "build": "cirra-kit build",
    "dev": "cirra-kit build --watch",
    "pack": "cirra-kit pack",
    "dist": "cirra-kit dist",
    "check-api": "cirra-kit check-api",
    "typecheck": "tsc --noEmit -p .",
    "test": "vitest run",
    "test:balance": "vitest run --config vitest.balance.config.ts"
  },
  "devDependencies": {
    "@types/node": "^22.20.5",
    "cirra-plugin-kit": "github:RedCarpG/cirra-plugin-kit#v0.1.1",
    "typescript": "~6.0.3",
    "vitest": "^5.0.5"
  }
}
```

- `esbuild` 不用自己装：工具包依赖它，而且钉死版本（`0.28.2`）。同一份代码换个 esbuild 版本编出来可能差一点，已经发过的版本 sha256 就对不上（`dist` 会拦）；升 esbuild 就是升工具包。
- `npm run build -- <id>` 这些原来的写法照样能用（单插件仓库里 id 可写可不写）。

`tsconfig.json`（`include` 相对写它的文件，只能各仓库自己写）：

```json
{
  "extends": "cirra-plugin-kit/tsconfig.json",
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`vitest.config.ts`、`vitest.balance.config.ts` 各一行：

```ts
export { default } from "cirra-plugin-kit/vitest";
export { default } from "cirra-plugin-kit/vitest-balance";
```

跑 `test/**/*.test.ts`，平衡门槛 `test/balance/` 只在 `test:balance` 里跑。要加自己的设置：`import { cirraTest } from "cirra-plugin-kit/vitest"`，写 `export default { test: { ...cirraTest(), testTimeout: 20000 } }`。

接口：

```ts
import type { CirraHost, CirraPlugin } from "cirra-plugin-kit/api";
import { apiFits, PLUGIN_TALK_LEVELS } from "cirra-plugin-kit/api";   // 常量、小函数照样能用，esbuild 打进包里
```

两项检查，加一个 `test/kit-checks.test.ts`：

```ts
import { fileURLToPath } from "node:url";
import { pictureProblems, placeNameProblems } from "cirra-plugin-kit/checks";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
describe("cirra-plugin-kit/checks", () => {
  it("图标、封面", () => expect(pictureProblems(ROOT)).toEqual([]));
  it("设置位置", () => expect(placeNameProblems(ROOT)).toEqual([]));
});
```

`.gitignore` 至少要有 `node_modules/`、`dist/`、`packages/`、`*.cirraplugin`。

Cirra 加载：本机 `cirra-deskpet/sidecar/local.json` 的 `pluginDirs` 加上游戏仓库的 `dist` 目录（比如 `X:/Project/Cirra/cirra-game-desk-warrior/dist`）。同一个 id 在几个目录里都有时，**排在前面的那个**生效（主线 `sidecar/src/plugins/discover.ts`）；所以搬家时要么把新目录排在 `cirra-plugins/dist` 前面，要么搬完把 `cirra-plugins/dist` 里的旧产物删掉。

### 为什么写 `cirra-plugin-kit/api`，不用 path 映射

原来写的是相对路径 `../../../api/plugin-api.js`，指着 `cirra-plugins` 根目录的 `api/`。搬走以后改成包名：

- **包名**（选的这个）：工具包的 `package.json` 用 `exports` 把 `cirra-plugin-kit/api` 指到 `api/plugin-api.ts`。tsc（`NodeNext`）、esbuild、vitest 都原生认，不要任何额外配置；文件在哪一层目录都一样写；看 import 就知道是从工具包来的。代价是搬家时改一次 import（一条 sed）。
- **TS path 映射**：`paths` 映射不了相对路径，`../../../api/plugin-api.js` 只能靠在游戏仓库外面放一个 `api/` 目录，或者再配 esbuild 和 vitest 的别名，三处配置要一起对。不选。

vitest 默认不转 `node_modules` 里的文件，共用配置里写了 `server.deps.inline: ["cirra-plugin-kit"]`，接口里的 `.ts` 才会被转。

## 发布（cirra-kit dist）

规则照 `cirra-plugins` 的 `docs/dist.md`：`index.json` 进公开仓库 `RedCarpG/cirra-plugin-dist`，包放 Release，一个插件一个版本一个 tag，`official: true` 且不在 `dist.exclude.json` 里的才发，查包（私人路径、密钥、`git` 邮箱和 `CIRRA_DIST_PRIVATE` 里的字、源码映射、仓库外的文件）的规则原样保留。脚本只写本机文件，不往外推。

拆成几个仓库以后，几个仓库写**同一份** `index.json`。为了互相不覆盖，和 `cirra-plugins` 原来的脚本比改了一处：

- **每个仓库只动自己有的插件的条目**，别的仓库的条目原样留着（输出里列出「别的仓库的，照旧」）。原来的脚本不带 `--only` 时会把「这个仓库里没有的」全删掉，现在不会了。
- 这个仓库的插件不在名单上了（改成非官方、写进 `dist.exclude.json`），照旧从列表里拿掉。
- 插件整个删掉了、或者搬去了别的仓库又不发了：脚本认不出它是谁的，要明说 `--remove <id>`。`--remove` 这个仓库里还有的插件会报错（那种用 `dist.exclude.json`）。
- 每次跑之前先在公开仓库的克隆里 `git pull`，跑完、建完 Release 立刻提交推送：两个仓库同时改 `index.json` 时，后推的那个会被拒，`pull --rebase` 后**重跑一次 `dist`** 再推（不要手工合并 `index.json`）。

## 截图时顺便查（cirra-kit playcheck）

演示页、验收截图的脚本照常跑，每截一张图就在页面里量一遍「人一眼看得出、测试抓不到」的毛病。截图脚本一行不用改：`playcheck` 用 `--import` 先装进同一个进程，改它拿到的 playwright。

```
npx cirra-kit playcheck --out playcheck -- tools/demo-page.mjs --out shots --scene camp,fight   # 方寸远征
npx cirra-kit playcheck --out playcheck -- test/screens/shoot.mjs                              # 棋枰
```

| 记什么 | 怎么量 |
| --- | --- |
| `error` | 页面报错：pageerror、console.error、window 的 error、没接住的 Promise 拒绝 |
| `small` | 字号小于 `--min-px`（默认 12，CSS 像素）。canvas 上 `fillText` 画的字也量，跟着 `drawImage` 从离屏画布放大搬到屏幕上的照放大后算（像素字；最多搬 8 手，「先 clip 再整块擦、重放」的局部重画也跟得上） |
| `low` | 对比度低于 `--min-contrast`（默认 3:1，WCAG 算法）。背景取截图上字框外面一圈的像素；两种算法取高的：字声明的颜色、字框里实际画出来的像素（描边、阴影算上） |
| `outside` | 字框伸出窗口 |
| `overlap` | 两串字的框交叠超过小的那个的 1/4 |
| `nonfinite` | 给了 `--state window.__S` 这类表达式时，遍历它找 NaN、Infinity |
| `not_assessed` | 量不了的，写原因，不当通过 |

不算的：被不透明（或毛玻璃、大半不透明）的东西盖住的字；CSS 模糊滤镜下有意做虚的字（汇总里报跳过了多少串）；被 overflow 整块裁掉的字。禁用的控件照记，不算 `low`。

结果在 `--out` 目录：`playcheck.tsv` 一行一条发现，`playcheck.json` 每串字的位置、字号、两种对比度。结束时按「同一类」归组打印。它只报观察，不改截图脚本的退出码；超没超阈值只是标出来，算不算问题由人看图定。

要 playwright：和截图脚本找的是同一份（本仓库、`NODE_PATH`、Node 全局目录）。量不到的要人看：字画成图片（不是 `fillText`）、CSS 动画中间的样子、真桌面上的点穿和窗口。

想法来自 [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) 的 `.claude/scripts/one-shot-driver.js`（MIT），按 Playwright 重写。

## 升版本

- 工具包用 `main` 一个分支，版本靠标签 `vX.Y.Z`，`package.json` 的 `version` 跟着标签改。
- 改了接口副本（主线接口变了）、命令行的行为、共用配置、检查规则、esbuild 版本：升版本、打标签、推。
  - 只是加东西、旧的写法照样能用：升第二位（`0.1.0` → `0.2.0`）。修小问题：升第三位。
  - 会让游戏仓库要改代码或配置的：在下面「更新记录」写清怎么改。
- 游戏仓库要跟：改 `package.json` 里的 `#vX.Y.Z`，`npm install`，跑 `typecheck`、`test`、`build`。
- 主线接口升了：在这个仓库 `npm run sync-api`（默认从旁边的 `../cirra-deskpet` 复制），`npm test`，提交、升版本、打标签。CI 会拿 `api/SOURCE.json` 里的提交核对副本（要设 `CIRRA_DESKPET_TOKEN`，没设只警告）。

本地改工具包、在游戏仓库里试：`npm install --install-links <工具包目录>`（装一份拷贝）。不要用 `npm link` 或不带 `--install-links` 的 `file:`：那样是符号链接，esbuild 会把接口的路径注释写成 `../cirra-plugin-kit/api/...`，`dist` 当成「打进了仓库外的文件」拦下，编出来的路径注释也和正式版不一样。试完改回 `github:RedCarpG/cirra-plugin-kit#vX.Y.Z`。

## 什么该进来

用户定的原则：**只放每个游戏（插件仓库）都一样的东西，第二个用的人出现了再往里提。**

- 该进来：主线接口的副本；编、打包、发布、查包的规则；共用的 tsconfig、vitest 配置；对所有插件都成立的检查（图标封面、设置位置）；新插件模板。
- 不进来：只有一个游戏用的工具，留在游戏自己的仓库。比如方寸远征的逐像素对比、演示页、开销测量（`tools/`），棋枰的引擎基准、字体切分（`bench/`、`fonts/`）。
- 也不进来：`cirra-plugins` 自己的东西，比如「CI 只跑改到的插件」的 `scripts/changed.mjs`（认 `servers/`、`dsh/`，只对那个多插件仓库有意义）、云上服务的配置。
- 拿不准的，先留在用它的仓库；等第二个仓库要用，再搬进来、升版本。

## 从哪来

2026-11-20 从 `RedCarpG/cirra-plugins`（`DEV` = `6766978`）拆出来。原来的东西和这里的对应：

| cirra-plugins | 做什么 | 假定了「很多插件、都在 plugins/*」的地方 | 这里 |
| --- | --- | --- | --- |
| `scripts/build.mjs` | 把 `plugins/<id>/` 用 esbuild 打成 `dist/<id>/index.mjs`，复制 `plugin.json`、README、CHANGELOG、LICENSE、`skills/`、`assets/`、`web/`、卸载脚本；先查 `plugin.json` | 插件只在 `plugins/<id>/`；id 必须等于文件夹名；接口版本读根目录 `api/` | `lib/build.mjs`：两种布局都认（`lib/layout.mjs`），单插件仓库不比文件夹名，接口版本读工具包的 `api/`。esbuild 选项一字未改 |
| `scripts/pack.mjs` | `dist/<id>/` 打成 `packages/<id>-<版本>.cirraplugin`（自己写的 zip，固定时间戳，同样内容字节一样，不带 `.map`） | 无（只看 `dist/`） | `lib/pack.mjs`，原样 |
| `scripts/dist.mjs` | 编、打包官方插件，查包，写 `index.json` 和 `release/`、`publish.txt` | 名单只看 `plugins/`；**不带 `--only` 时把仓库里没有的条目全删**；`--only` 时只留仓库里还在名单上的；`dist-index.ts` 读 `shared/`；查依赖许可看 `plugins/<id>/node_modules` | `lib/dist.mjs`：别的仓库的条目照旧、加 `--remove`；工具包自己打进去的接口代码不算「没有开源许可的依赖」 |
| `shared/dist-index.ts` | `index.json` 的格式、`checkDistIndex`、`parseDistIndex` | 无 | `lib/dist-index.ts`，原样 |
| `dist.exclude.json` | 不发的插件 id | 写了仓库里没有的 id 就报错 | 每个仓库可以有自己的一份（没有就是空的） |
| `scripts/sync-api.mjs` | 从 `cirra-deskpet/sidecar/src/shared/` 复制 8 个接口文件到 `api/`，`--check` 只比 | 副本在仓库根 `api/` | `lib/sync-api.mjs`，副本只在工具包；游戏仓库里 `check-api` 比的是装着的那份 |
| `scripts/new.mjs` + `templates/` | 生成 `plugins/<id>/` 起步文件 | 只生成到 `plugins/<id>/`；模板 import `../../../api/plugin-api.js` | `lib/new.mjs` + `templates/`：模板改成 `cirra-plugin-kit/api`；单插件仓库里拒绝 |
| `scripts/changed.mjs` | CI 只跑改到的插件 | 整个就是为多插件仓库写的 | **不搬**，留在 cirra-plugins |
| `scripts/pictures.test.ts`、`place-names.test.ts` | 每个插件的图标封面、设置位置 | 遍历 `plugins/*`；`pictures` 写死了「两个小游戏都有图标和封面」 | `lib/checks.ts`，改成对一个插件文件夹查、回问题列表 |
| `scripts/scripts.test.ts`、`dist.test.ts`、`new.test.ts` | 上面脚本的测试 | 临时仓库里复制 `api/`、`shared/` | `test/`，加了单插件仓库、多仓库共用 `index.json`、命令行的用例 |
| `tsconfig.json` | 严格模式、`NodeNext`、`verbatimModuleSyntax` 等 | `include` 写的是 `plugins/*/src` 这些 | `tsconfig.base.json`：只有 `compilerOptions`，选项一字未改 |
| `vitest.config.ts`、`vitest.balance.config.ts` | 默认测试排除 `test/balance/`；平衡门槛单独跑 | `plugins/*/test`；还有给 `servers/` 的 cloudflare 替身 | `config/vitest*.mjs`：两种布局都认，去掉 cloudflare 替身 |
| `.github/workflows/ci.yml` | 类型检查、测试、编、打包；拿 `CIRRA_DESKPET_TOKEN` 核对 `api/` | 按改动挑插件 | `.github/workflows/ci.yml`：typecheck + test + 核对接口，不挑 |

两个游戏在 `cirra-plugins` 里用到的根目录的东西（搬家时都要在游戏仓库里有着落）：

- `api/`：`plugin-api.ts`（23 处 import，类型为主；棋枰还用了 `apiFits`、`PLUGIN_TALK_LEVELS`、`PLUGIN_MOMENTS` 这几个值），它再引 `plugin-games.ts`、`plugin-api-theme.ts` 等。
- 根 `package.json` 的 devDependencies：`@types/node ^22.20.5`、`esbuild ^0.28.2`（锁的 0.28.2）、`typescript ~6.0.3`、`vitest ^5.0.5`。两个游戏自己的 `package.json` 没有依赖。
- 根 `tsconfig.json` 的选项、`vitest.config.ts` 的 include 和平衡门槛排除。
- `npm run` 的 `build`、`dev`、`pack`、`dist`、`typecheck`、`test`、`test:balance`、`check-api`。
- 棋枰的 `test/theme.test.ts` 读 `cirra-plugins/docs/minigames/board-games/options/*.css`（`join(ROOT, "..", "..", "docs", …)`）：搬家时这几份主题要跟着搬，路径要改。
- 棋枰的 `*.dom.test.ts`、`test/screens/shoot-*.mjs` 用 Playwright（没装就跳过），根目录没装它，搬家后也一样。

## 测试

`npm test`。测试的临时仓库建在 `node_modules/.cache/cirra-kit-test/` 底下，不放系统临时目录：带沙箱的本机会话里 esbuild 不能往系统临时目录写。

## 来源与维护

- 来源：`RedCarpG/cirra-plugins` 的 `scripts/`、`shared/dist-index.ts`、根配置、`.github/workflows/ci.yml`（`DEV` `6766978`，2026-11-20）。
- 源头：这个仓库（`RedCarpG/cirra-plugin-kit`，`main`）。接口副本的源头是 `cirra-deskpet/sidecar/src/shared/`，只在主线改。
- 怎么改：在 `main` 上改、`npm run typecheck`、`npm test`，升 `package.json` 版本、打标签、推；在下面加一行。

## 更新记录

| 版本 | 日期 | 改了什么 |
| --- | --- | --- |
| 0.1.0 | 2026-11-20 | 从 cirra-plugins 拆出来：接口副本（主线 `3905781`，接口 1.40）、`cirra-kit` 命令行、共用 tsconfig 和 vitest 配置、两项检查、模板。`dist` 改成只动本仓库的条目，加 `--remove` |
| 0.1.1 | 2026-11-20 | 接口副本同步到主线 `49b0b5b`（接口仍是 1.40，`plugin-api-character.ts` 的 `accent` 说明改成「你给人物单独挑的颜色优先」，只改注释）。游戏仓库不用改代码 |
| 0.2.0 | 2026-11-22 | 加 `cirra-kit playcheck`（`lib/playcheck.mjs`）：截图时顺便量字号、对比度、交叠、伸出窗口、页面报错、NaN。在方寸远征的演示页、棋枰的 `test/screens/shoot.mjs` 上跑过。游戏仓库不用改代码 |
| 0.3.0 | 2026-11-28 | 接口副本同步到主线 `9d589a8`（**来自主线 DEV、主线 main 还没有**；接口仍是 1.40）：`PluginWindowSpec` 加可选的 `maximizable?: boolean`（双击 `cirra.drag` 那块铺满工作区，再双击回原样，要 `resizable: true`；主线 `docs/plugin-windows.md` §7 W2）。别的接口没变。游戏仓库不用改代码，想用就在 `plugin.json` 的窗口里写 `"maximizable": true`；主线 main 合进来之前，正式版 Cirra 不认这个字段 |
| 0.4.0 | 2026-11-28 | 接口副本同步到主线 `ef433a5`（**来自主线本地 DEV，没推**，CI 核对副本那步可能找不到这个提交），接口 1.40 → **1.41**：新文件 `plugin-api-window.ts`，类型 `CirraPageWindow`（小窗页面的 `cirra.maximize()`、`maximized()`、`onMaximize(fn)`、`minimize()`，只有 `window.js` 给，插件后台的 `CirraHost` 没变），`plugin-api.ts` 里 `export *` 出来。`sync-api` 的名单加上 `plugin-api-window.ts`（1.41 起）。游戏仓库：用这几个方法的把 `plugin.json` 的 `cirra.api` 升到 1.41，用前看 `typeof cirra.maximize === "function"` |
| 0.5.0 | 2026-11-28 | 接口副本同步到主线 `9ffa3a5`（**来自主线本地 DEV，没推**，CI 核对副本那步可能找不到这个提交），接口 1.41 → **1.46**：1.42 设置按钮做完交回 `note`、1.43 通知链接能开插件自己的小窗、1.44 长音频转文字 `cirra.voice.transcribe`（`PluginAudio`、`voice` 挪进新文件 `plugin-api-voice.ts`）、1.45 拖来的链接交给插件读（`contributes.linkReaders`、`cirra.links.onRead`，新文件 `plugin-api-links.ts`）、1.46 小窗大小上限 1200 × 900 → **2560 × 1600**（`PLUGIN_WINDOW_MAX_WIDTH` / `_HEIGHT`，开窗时再夹进屏幕工作区）。`sync-api` 的名单加上 `plugin-api-voice.ts`（1.44 起）、`plugin-api-links.ts`（1.45 起）。游戏仓库：`plugin.json` 小窗写到 1200 × 900 以上的把 `cirra.api` 升到 1.46（老 Cirra 会夹回 1200 × 900）；测试里 `satisfies CirraHost` 的假 cirra 要补 `voice`、`links` 里新加的方法 |
