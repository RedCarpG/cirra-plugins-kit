// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-window.ts，提交 cd1a164eb097d95be1bb957a4caef002f272de10。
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
