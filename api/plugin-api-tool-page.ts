// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-tool-page.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 工具页面（接口 1.56 的 cirra.toolPage，docs/plugins.md §9.62、docs/main-window.md §13.6）：插件把它连的那个本机软件的网页
// 报给 Cirra，主窗口最左边一列「工具」那一组照着画；点到这个地址的链接也在 Cirra 的窗口里打开，不开浏览器。
// plugin.json 的 contributes 里要写 "toolPage": true（打开前给你看「在 Cirra 的窗口里显示……」）。只收这台电脑上的地址。
// 以后对外。纯类型和纯函数（前端、sidecar 都用），插件仓库 sync-api 一起复制。

/** 名字最多几个字（最左边一列很窄）。 */
export const TOOL_PAGE_LABEL_MAX = 20;

/** 插件报的一个工具页面。 */
export interface PluginToolPage {
  /** 网页地址：只能是这台电脑上的，`http://127.0.0.1:<端口>` 或 `http://localhost:<端口>`（后面可以带路径）。 */
  url: string;
  /** 最左边一列里的名字（软件的名字，像 MarketLens），最多 20 个字。 */
  label: string;
}

/** 单独运行（接口 1.63）：用 toolPage.startAlone 启动的程序不跟着 Cirra 一起关。 */
export interface PluginAlonePermission {
  /** 启动的程序单独运行：Cirra 退出、重启后它还开着，插件要自己能关掉它。 */
  alone?: boolean;
}

/** startAlone 起什么（接口 1.63）。 */
export interface PluginAloneProgram {
  /** 程序：一个名字（像 node，到 PATH 里找），或者绝对路径。不经过命令行窗口，.cmd、.bat 不行。 */
  file: string;
  args?: readonly string[];
  /** 在哪个文件夹里起（绝对路径）。 */
  cwd: string;
  /** 它说的话写进插件数据目录里的哪个文件（只写文件名，像 marketlens.log），每次从头写。没起来时原因也写在里面。 */
  log: string;
}

/** 她答话时想展示的一页（接口 1.66 的 toolPage.show）。 */
export interface PluginPageShow {
  /** 要展示的地址，和 set 报的同一个来源。切过去、打开的那一刻才取：软件启动后端口可能变。只换 # 后面的部分，页面不会重新加载。 */
  url: () => string;
  /** 软件没开着时怎么启动（等到起来、并且用 set 报了页面）：成了回 null，不成回为什么。只在主人点了「打开」、页面又没报着时才跑。不给就不启动。 */
  start?: () => Promise<string | null> | string | null;
  /** 按钮上写「打开 <label>」，最多 20 个字。不给用 set 报过的名字。 */
  label?: string;
}

/** "shown"：页面正显示着，已经切过去。"offered"：回答下面放了「打开」，主人点了才开。"no"：这次不展示（不是主人在电脑上问的）。 */
export type PluginPageShown = "shown" | "offered" | "no";

/** 工具页面（接口 1.56）：一个插件一个。plugin.json 的 contributes 里要写 "toolPage": true，不然调了会出错。 */
export interface PluginToolPageHost {
  readonly toolPage: {
    /** 报（或者换）工具页面；`null` 是撤掉（软件没找到、你把地址清空了）。地址不是本机的会出错。插件关了自动撤掉。 */
    set(page: PluginToolPage | null): void;
    /**
     * 正在跑的这个工具，是不是主人这句话要看页面时叫的（「打开给我看」；接口 1.58，以后对外）。不在工具的 run 里、不是主人说的都是 false。
     * 打开之前要先做点什么（启动那个软件）的，先问这个。
     */
    asked(): boolean;
    /**
     * 在 Cirra 的窗口里打开自己工具页面的某一页（接口 1.58，以后对外）：和 set 报的同一个来源（主机、端口）。只在 asked() 是 true 时，或者在处理自己小窗发来的（windows.onMessage，你点了页面上的按钮）时开，开了回 true。
     * 接口 1.60 起，主人在设置窗口里亲手改你的一项、点你的一个按钮的那一下里也能开（set / action 里，连它里面等的那几秒）：拨上「启动」开关、程序起来以后把页面打开。她在聊天里替你改的不算。
     * 地址里可以带一次性的登录（# 后面），Cirra 不记进日志、不给模型。
     */
    open(url: string): boolean;
    /**
     * 她答话时展示一页（接口 1.66，以后对外；docs/show-pages.md）：页面正显示着就直接切过去，不抢焦点；没显示着就在这次回答下面放一个「打开」。
     * 只能在工具的 run 里调，最多等一秒，不等主人点。一次回答最多一个按钮，后调的算。答案本身要完整，别等主人看了页面才明白。
     */
    show(page: PluginPageShow): Promise<PluginPageShown>;
    /**
     * 启动自己连的那个软件，让它单独运行（接口 1.63，以后对外）：Cirra 退出、重启、更新后它还开着。插件自己 spawn 的会跟着 Cirra 一起结束。
     * 要 plugin.json 的 permissions 写 "alone": true。交给 Cirra 去起，不等结果：起来没有看它的地址通不通，没起来看 log 那个文件。
     * 只在主人要的时候用（拨了开关、点了按钮、主人打开了随 Cirra 启动）；怎么关掉它由插件管。
     */
    startAlone(program: PluginAloneProgram): void;
  };
}

/** 发给窗口的一项：哪个插件报的、名字、地址。 */
export interface ToolPageEntry {
  plugin: string;
  label: string;
  url: string;
  /** 那个网页自己的图标（data: 地址）：Cirra 自己从它的首页找的（sidecar 的 tool-page-icon.ts），插件不用管。没找到不带。 */
  icon?: string;
}

/**
 * 一个地址的来源（`http://127.0.0.1:8787`），只认这台电脑上的：http、主机是 127.0.0.1 或 localhost、写了端口、不带用户名密码。
 * 不是的回 null。Rust 那边（tools_window.rs 的 local_origin）是同一条规矩。
 */
export function localOrigin(url: string): string | null {
  const m = /^http:\/\/(127\.0\.0\.1|localhost):(\d{1,5})(?:[/?#]|$)/.exec(url);
  if (!m) return null;
  const port = Number(m[2]);
  return port >= 1 && port <= 65535 ? `http://${m[1]}:${port}` : null;
}
