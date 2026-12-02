// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-theme.ts，提交 7297f9cfc927ff439f9ccff2b88f87cfdc465e60。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 插件网页跟 Cirra 主题（接口 1.33，docs/plugins.md §9.38、docs/menu-redesign.md §4.1–4.3）。
// plugin.json 的 theme 写跟多少；插件页面里 window.js 给的 cirra.theme 拿到的就是 CirraTheme。
// 插件仓库 sync-api 一起复制（plugin-api.ts export * 它）；纯 TS，不碰 Node。

/** plugin.json 的 theme：follow 全跟（默认）；palette 只取配色（壳不给页面套默认字体、字色）；own 不跟（只拿到深浅，不发颜色）。 */
export type PluginThemeMode = "follow" | "palette" | "own";
export const PLUGIN_THEME_MODES: readonly PluginThemeMode[] = ["follow", "palette", "own"];
/** 不认识的、没写的当 follow。 */
export const pluginThemeMode = (value: unknown): PluginThemeMode => (PLUGIN_THEME_MODES.includes(value as PluginThemeMode) ? (value as PluginThemeMode) : "follow");

/** 界面风格（「外观 ▸ 界面风格」）的名字。以后可能多，不认识的当 "line"。 */
export const CIRRA_STYLES = ["line", "ink", "ink-cool", "slash"] as const;
export type CirraStyle = (typeof CIRRA_STYLES)[number];

/** 颜色都是 "#rrggbb"：壳把 color-mix、半透明算成实色（叠在 bg 上）再发，canvas 直接能用。 */
export interface CirraThemeColors {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  line: string;
  border: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentText: string;
  ok: string;
  error: string;
  alert: string;
  bubbleBg: string;
  bubbleText: string;
  bubbleBorder: string;
}

/** 页面里 cirra.theme.now() / onChange 拿到的。theme 是 "own" 时 colors 是空对象。 */
export interface CirraTheme {
  dark: boolean;
  style: CirraStyle | (string & {});
  colors: CirraThemeColors | Record<string, never>;
  /** family、mono 是字体栈；size 是正文字号（像素，跟「外观 ▸ 字号」）。 */
  font: { family: string; mono: string; size: number };
  /** 圆角（像素）。 */
  radius: { normal: number; small: number };
  /** 系统关了动画效果（prefers-reduced-motion）。这时 --cirra-motion 是 0ms。 */
  reducedMotion: boolean;
}

/** 页面里的 cirra.theme（window.js 给；老 Cirra 没有，用前写 `if (cirra.theme)`）。 */
export interface CirraPageTheme {
  /** 壳还没发来（页面 ready 之前）是 null。 */
  now(): CirraTheme | null;
  /** 外观一变就调；注册时已经有了马上调一次。回一个取消函数。 */
  onChange(fn: (theme: CirraTheme) => void): () => void;
}

// ── 设置网页块（接口 1.34，docs/plugins.md §9.39、docs/menu-redesign.md §4.5） ──
// 插件在详细页（以后还有游戏中心详情）描述画的「设置」下面嵌一块自己的网页。页面和小窗一样引 /_/window.js，
// 有 send / onMessage / setHeight / theme，没有 drag / close / hit / desktop / onPause（调了没反应）。
// 插件这边当成一个叫 "settings" 的窗口：cirra.windows.onMessage("settings", …)、post("settings", …)；不能 open、close。

/** 设置网页块在插件那边的窗口名：contributes.windows 里不许用。 */
export const SETTINGS_PAGE_WINDOW = "settings";
/** 网页块的高度（逻辑像素）：plugin.json 写的初始值和页面 setHeight 都夹在这里面，和小窗一样。 */
export const SETTINGS_PAGE_MIN_HEIGHT = 40;
export const SETTINGS_PAGE_MAX_HEIGHT = 900;
export const SETTINGS_PAGE_DEFAULT_HEIGHT = 320;

/** plugin.json 的 settings.page：web/ 里的一个 .html，和初始高度。 */
export interface PluginSettingsPage {
  file: string;
  height: number;
}

// ── 图标、封面（接口 1.36，docs/plugins.md §9.41、docs/menu-redesign.md §4.4） ──
// plugin.json 的 icon（所有插件）、game.cover（小游戏）：web/ 里的 png / svg / webp。写错了、太大了不让插件打不开，
// 丢掉这一项、记一句警告，界面用名字第一个字的字块。没打开的插件也显示（Rust 的 cirraplugin 协议单给这两个文件）。

/** web/ 里的一张图：一段段小写字母、数字、点、下划线、短横线，扩展名 png / svg / webp（不能有 ..）。 */
export const PLUGIN_PICTURE_FILE = /^web\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:png|svg|webp)$/;
/** icon 最大多少字节（正方形，菜单里画 16px、卡片里 32–52px）。 */
export const PLUGIN_ICON_MAX = 64 * 1024;
/** game.cover 最大多少字节（16:9，游戏中心卡片、详情的大封面）。 */
export const PLUGIN_COVER_MAX = 512 * 1024;

/** plugin.json 顶上的 icon（接口 1.36）。PluginManifest 继承它（plugin-api.ts 快到 600 行，放这里）。 */
export interface PluginPictureManifest {
  /** web/ 里的一张正方形图，≤ 64 KB。 */
  icon?: string;
}
