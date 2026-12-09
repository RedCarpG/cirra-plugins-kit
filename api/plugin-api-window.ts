// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-window.ts，提交 4dab089b8bb7ddffa73b658788eaac53a22ddd69。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 插件小窗页面里的窗口按钮（接口 1.41，docs/plugin-windows.md §7 W2、W3，docs/plugins.md §9.46）：window.js 给，插件后台没有。
// 纯类型和常量，插件仓库 sync-api 一起复制。以后对外。

/**
 * plugin.json 里小窗 `width`、`height` 的上下限（逻辑像素，超了夹回来）。1.46 起上限是 2560 × 1600（以前 1200 × 900）：
 * 开窗时 Rust 还会把大小夹进那块屏的工作区（宽、高各夹各的），所以写大了不会出屏幕，小屏上只是铺满（docs/plugin-windows.md §7）。
 */
export const PLUGIN_WINDOW_MIN_WIDTH = 120;
export const PLUGIN_WINDOW_MAX_WIDTH = 2560;
export const PLUGIN_WINDOW_MIN_HEIGHT = 60;
export const PLUGIN_WINDOW_MAX_HEIGHT = 1600;

/**
 * plugin.json 小窗的最小宽高（接口 1.51，docs/plugin-windows.md §7 W6，docs/plugins.md §9.57）。以后对外。
 * - 只在 `resizable: true` 时有用（不能拉伸的小窗本来就是 width × height）；桌面层（`layer: "overlay"`）不认。
 * - 单位是逻辑像素（和 width、height 一样，换了缩放也是那么大）。两项各写各的，只写一项另一项照旧。
 * - 夹进 PLUGIN_WINDOW_MIN_* 到 PLUGIN_WINDOW_MAX_*；不是数的当没写。比开窗的 width、height 还大：开窗大小抬到最小值。
 * - 没写的那一边照旧：最小拉到 240 × 160（width、height 比这还小就以它为准）。写了就以写的为准，可以比 240 × 160 小。
 * - 用户拖边、最大化回来、记下的大小（插件升版本加大了最小值）、换到缩放不同的屏都守住；那块屏的工作区比最小值还小时以工作区为准，不撑出屏幕。
 * - 老 Cirra（1.51 以前）不认，照旧能拉到很小：靠它排版的插件把 `cirra.api` 写到 1.51。
 */
export interface PluginWindowMinSize {
  minWidth?: number;
  minHeight?: number;
}

/** plugin.json 小窗的叠放（docs/plugin-windows.md §7 W4，docs/plugins.md §9.NEXT）。可选字段，不升接口号：老 Cirra 不认，照旧置顶。以后对外。 */
export interface PluginWindowStacking {
  /**
   * 写 `false`：这个小窗是普通窗口：不置顶（切到别的程序会被盖住）、一直在任务栏里（名字是小窗的 `title`，图标是插件的 `icon`），
   * 适合铺满屏幕的大窗口（棋盘、编辑器）。不写或写 `true` 是默认的置顶小窗、不进任务栏。桌面层（`layer: "overlay"`）不认。
   */
  alwaysOnTop?: boolean;
}

/**
 * 页面里 cirra 多的这几样。老 Cirra 没有：用前看 `typeof cirra.maximize === "function"`（minimize 同理），没有就别显示按钮。
 * 设置网页块、游戏中心里的页面也有这几个方法，但调了没反应（只有小窗有）。
 */
export interface CirraPageWindow {
  /** 和双击 `cirra.drag` 那块一样：最大化、再调回原样。plugin.json 的这个小窗没写 `maximizable: true`（要同时 `resizable: true`）的不吭声。 */
  maximize(): void;
  /** 现在是不是最大化着。开窗时是 false（关窗会忘掉最大化过）。 */
  maximized(): boolean;
  /** 最大化了、回原样了就调（按钮、双击都算；不能最大化的小窗永远不调）。注册时不调，初始值看 maximized()。回一个取消函数。 */
  onMaximize(fn: (maximized: boolean) => void): () => void;
  /**
   * 收进任务栏：小窗临时出现在任务栏，点它（或从游戏中心、桌宠再开）回来，回来再藏回去。和关窗不同：页面不卸、状态都在。
   * 收起时调页面的 `cirra.onPause`，回来调 `onResume`（和全屏、打游戏模式的停合在一起算：两样都没了才 resume）。桌面层（layer: overlay）不吭声。
   */
  minimize(): void;
}
