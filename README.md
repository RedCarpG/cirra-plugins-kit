# cirra-plugins-kit

做 [Cirra](#关于-cirra)（Windows 上的 AI 桌宠）插件和小游戏用的工具：插件接口的类型、编译打包发布的命令行、共用的 TypeScript 和 vitest 配置、每个插件都该过的两项检查、新插件的模板。

插件仓库依赖这个仓库的某个**标签版本**（`github:RedCarpG/cirra-plugins-kit#vX.Y.Z`）：工具改了，哪个仓库想跟再升，不会被别人的改动拖着走。改了什么见 [CHANGELOG.md](CHANGELOG.md)。

## 里面有什么

| 东西 | 在哪 | 怎么用 |
| --- | --- | --- |
| 插件接口 | `api/`（`SOURCE.json` 记着是 Cirra 哪个版本的接口） | `import type { CirraHost } from "cirra-plugins-kit/api"`；别的文件 `cirra-plugins-kit/api/plugin-games` 这样写 |
| 命令行 `cirra-kit` | `bin/cirra-kit.mjs`，实现在 `lib/` | `build`、`dev`、`pack`、`dist`、`new`、`version`、`playcheck`，见下 |
| 截图时顺便查（字号、对比度、交叠、报错） | `lib/playcheck.mjs` | `cirra-kit playcheck -- <截图脚本>`，见「截图时顺便查」 |
| 共用的 tsconfig | `tsconfig.base.json` | `"extends": "cirra-plugins-kit/tsconfig.json"` |
| 共用的 vitest 配置 | `config/vitest.mjs`、`config/vitest-balance.mjs` | `export { default } from "cirra-plugins-kit/vitest"` |
| 查有没有不该公开的 | `lib/scan.mjs` | `cirra-kit scan [--links]`，见「公开前查一遍」 |
| 设置页规范的检查 | `api/settings-guidelines.ts`（从主线复制） | `import { checkSettingsSchema } from "cirra-plugins-kit/api/settings-guidelines"`，在测试里交给它插件那一栏的设置描述；规矩在 Cirra 主线的 `docs/settings-guidelines.md` |
| 两项检查 | `lib/checks.ts` | `pictureProblems`（图标、封面）、`placeNameProblems`（写的「大类 ▸ 小类」设置位置），在自己的测试里调 |
| `index.json` 的格式 | `lib/dist-index.ts` | `cirra-plugins-kit/dist-index`；`dist` 用它 |
| 新插件模板 | `templates/` | `cirra-kit new plugin\|game <id>`（只在多插件仓库里） |

命令行认两种仓库：根目录有 `plugin.json` 的是**单插件仓库**（比如一个游戏一个仓库），否则是**多插件仓库**（`plugins/<id>/plugin.json`）。都在仓库根目录跑，产物都在根目录的 `dist/<id>/`、`packages/`。

```
cirra-kit build [<id>...]          编到 dist/<id>/（plugin.json + 打包好的 index.mjs + README/CHANGELOG/web/…）
cirra-kit build --watch [<id>...]  改了就重编（dev 一样）
cirra-kit pack [<id>...]           打成 packages/<id>-<版本>.cirraplugin（zip，不带 .map）
cirra-kit dist --out <目录> [--only a,b] [--remove x,y] [--repo o/name]   发布准备，见「发布」
cirra-kit new plugin|game <id> [--name 中文名]                            多插件仓库里起一个新插件
cirra-kit scan [--links]                       查仓库里有没有不该公开的东西，见「公开前查一遍」
cirra-kit version                              工具包版本、接口版本
cirra-kit playcheck [--out 目录] [--min-px 12] [--min-contrast 3] [--state 表达式] -- <截图脚本> [参数…]
                                               跑截图脚本，每截一张就量一遍，见「截图时顺便查」
cirra-kit check-api / sync-api                 只给维护这个仓库的人用：和 Cirra 源码里的接口比、从那里复制
```

## 在插件仓库里用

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
    "typecheck": "tsc --noEmit -p .",
    "test": "vitest run",
    "test:balance": "vitest run --config vitest.balance.config.ts"
  },
  "devDependencies": {
    "@types/node": "^22.20.5",
    "cirra-plugins-kit": "github:RedCarpG/cirra-plugins-kit#v0.6.0",
    "typescript": "~6.0.3",
    "vitest": "^5.0.5"
  }
}
```

- `esbuild` 不用自己装：工具包依赖它，而且钉死版本（`0.28.2`）。同一份代码换个 esbuild 版本编出来可能差一点，已经发过的版本 sha256 就对不上（`dist` 会拦）；升 esbuild 就是升工具包。
- 单插件仓库里 `npm run build` 不用写 id；多插件仓库里 `npm run build -- <id>` 只编那一个。

`tsconfig.json`（`include` 相对写它的文件，只能各仓库自己写）：

```json
{
  "extends": "cirra-plugins-kit/tsconfig.json",
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`vitest.config.ts`、`vitest.balance.config.ts` 各一行：

```ts
export { default } from "cirra-plugins-kit/vitest";
export { default } from "cirra-plugins-kit/vitest-balance";
```

跑 `test/**/*.test.ts`，平衡门槛 `test/balance/` 只在 `test:balance` 里跑。要加自己的设置：`import { cirraTest } from "cirra-plugins-kit/vitest"`，写 `export default { test: { ...cirraTest(), testTimeout: 20000 } }`。

接口：

```ts
import type { CirraHost, CirraPlugin } from "cirra-plugins-kit/api";
import { apiFits, PLUGIN_TALK_LEVELS } from "cirra-plugins-kit/api";   // 常量、小函数照样能用，esbuild 打进包里
```

接口是从包名引的（`package.json` 的 `exports` 把 `cirra-plugins-kit/api` 指到 `api/plugin-api.ts`）：tsc（`NodeNext`）、esbuild、vitest 都原生认，不用配 path 映射。vitest 默认不转 `node_modules` 里的文件，共用配置里写了 `server.deps.inline: ["cirra-plugins-kit"]`，接口里的 `.ts` 才会被转。

两项检查，加一个 `test/kit-checks.test.ts`：

```ts
import { fileURLToPath } from "node:url";
import { pictureProblems, placeNameProblems } from "cirra-plugins-kit/checks";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
describe("cirra-plugins-kit/checks", () => {
  it("图标、封面", () => expect(pictureProblems(ROOT)).toEqual([]));
  it("设置位置", () => expect(placeNameProblems(ROOT)).toEqual([]));
});
```

`.gitignore` 至少要有 `node_modules/`、`dist/`、`packages/`、`*.cirraplugin`。

开发时让 Cirra 加载：把插件仓库的 `dist` 目录加进 Cirra 的插件目录（`pluginDirs`）。同一个 id 在几个目录里都有时，**排在前面的那个**生效。

## 发布（cirra-kit dist）

`index.json` 进公开仓库 `RedCarpG/cirra-plugins-dist`（`--repo` 可以换），包放 Release，一个插件一个版本一个 tag。只发 `plugin.json` 里 `official: true`、而且不在仓库根目录 `dist.exclude.json` 里的插件。发之前查包：私人路径、密钥、`git` 邮箱和环境变量 `CIRRA_DIST_PRIVATE` 里写的字、源码映射、仓库外的文件，有就拦下。脚本只写本机文件，不往外推。

几个插件仓库写**同一份** `index.json`，为了互相不覆盖：

- **每个仓库只动自己有的插件的条目**，别的仓库的条目原样留着（输出里列出「别的仓库的，照旧」）。
- 这个仓库的插件不在名单上了（改成非官方、写进 `dist.exclude.json`），照旧从列表里拿掉。
- 插件整个删掉了、或者搬去了别的仓库又不发了：脚本认不出它是谁的，要明说 `--remove <id>`。`--remove` 这个仓库里还有的插件会报错（那种用 `dist.exclude.json`）。
- 每次跑之前先在公开仓库的克隆里 `git pull`，跑完、建完 Release 立刻提交推送：两个仓库同时改 `index.json` 时，后推的那个会被拒，`pull --rebase` 后**重跑一次 `dist`** 再推（不要手工合并 `index.json`）。

## 公开前查一遍（cirra-kit scan）

查 git 跟踪的每个文本文件（锁文件、图片、字体不查），有一处就退出码 1，适合放进 CI：

- 个人路径（`C:\Users\…`、`/home/…`）、`docs/local`； <!-- scan:allow -->
- 各家的密钥和令牌（GitHub、Anthropic、OpenAI、Slack、AWS、Google、Notion、Telegram）、私钥；
- 邮箱（示例域名和 noreply 不算）；
- 开发记录的口气（「用户定」「用户说」这类）； <!-- scan:allow -->
- 私人的字：git 的 `user.email`，和环境变量 `CIRRA_DIST_PRIVATE`（逗号隔开，比如你的名字）；
- `--links`：链到的 GitHub 仓库外人打不打得开（私有的、删了的都算）。要联网；CI 里给 `CIRRA_SCAN_TOKEN: ${{ secrets.GITHUB_TOKEN }}` 免得撞限额。

测试里常用的占位用户名（`me`、`u`、`user`、`runner`、`nobody`……）不算个人路径；git 的 SSH 地址（`git@github.com`）、高清图文件名（`icon@2x.png`）不算邮箱。故意要留的一行（测试里造的假密钥之类）在同一行写上 `scan:allow`。只查现在的文件，不查历史。报出来的字会遮掉用户名、邮箱前缀、密钥本体，CI 日志公开也不怕。

不公开的部分（私人的开发文档、给 AI 的规矩）写进 `package.json`，不查：

```json
{ "cirraScan": { "skip": ["docs/", "CHANGELOG.md", "CLAUDE.md", ".claude/"] } }
```

以 `/` 结尾的是文件夹，别的是一个文件（也认同名的文件夹）。

## 截图时顺便查（cirra-kit playcheck）

演示页、验收截图的脚本照常跑，每截一张图就在页面里量一遍「人一眼看得出、测试抓不到」的毛病。截图脚本一行不用改：`playcheck` 用 `--import` 先装进同一个进程，改它拿到的 playwright。

```
npx cirra-kit playcheck --out playcheck -- tools/demo-page.mjs --out shots --scene camp,fight
npx cirra-kit playcheck --out playcheck -- test/screens/shoot.mjs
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

- 用 `main` 一个分支，版本靠标签 `vX.Y.Z`，`package.json` 的 `version` 跟着标签改，改了什么写进 [CHANGELOG.md](CHANGELOG.md)。
- 只是加东西、旧的写法照样能用：升第二位（`0.5.0` → `0.6.0`）。修小问题：升第三位。会让插件仓库要改代码或配置的，在 CHANGELOG 里写清怎么改。
- 插件仓库要跟：改 `package.json` 里的 `#vX.Y.Z`，`npm install`，跑 `typecheck`、`test`、`build`。

本地改工具包、在插件仓库里试：`npm install --install-links <工具包目录>`（装一份拷贝）。不要用 `npm link` 或不带 `--install-links` 的 `file:`：那样是符号链接，esbuild 会把接口的路径注释写成 `../cirra-plugins-kit/api/...`，`dist` 当成「打进了仓库外的文件」拦下，编出来的路径注释也和正式版不一样。试完改回 `github:RedCarpG/cirra-plugins-kit#vX.Y.Z`。

### 接口从哪来（维护者）

`api/` 是 Cirra 源码 `sidecar/src/shared/` 里插件接口的副本，只在 Cirra 那边改。接口升了：在这个仓库 `npm run sync-api -- --from <Cirra 源码目录>`（不写就用环境变量 `CIRRA_DESKPET`，再不然找旁边的 `../cirra-deskpet`、上一层的 `../../cirra-deskpet`；都找不到会直说找不到），`npm test`，提交、升版本、打标签。CI 拿 `api/SOURCE.json` 里的提交核对副本，要设 `CIRRA_DESKPET_TOKEN`；没设（比如别人的 fork）就跳过这一步。

## 什么该进来

**只放每个插件仓库都一样的东西，第二个用的人出现了再往里提。**

- 该进来：插件接口；编、打包、发布、查包的规则；共用的 tsconfig、vitest 配置；对所有插件都成立的检查（图标封面、设置位置）；新插件模板。
- 不进来：只有一个插件用的工具，留在那个插件自己的仓库。
- 拿不准的，先留在用它的仓库；等第二个仓库要用，再搬进来、升版本。

## 测试

`npm test`。测试的临时仓库建在 `node_modules/.cache/cirra-kit-test/` 底下，不放系统临时目录：带沙箱的环境里 esbuild 不能往系统临时目录写。

## 关于 Cirra

Cirra 是常驻 Windows 桌面的 AI 桌宠，插件能给她加功能、加小游戏。Cirra 本体和插件接口的完整说明还没公开，这个仓库先放出来给想做插件的人看。

## 许可

[MIT](LICENSE)。
