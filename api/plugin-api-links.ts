// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-links.ts，提交 9668fd4a3d85f1f91b7fffa5bfa3b632e17c6a82。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里「拖来的链接交给插件读」那几样（接口 1.45，docs/plugins.md §9.50）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。
//
// 你把网页链接拖给她时，Cirra 平常自己去取这一页的字（chat/fetch-page.ts）。有的网站取回来没用（YouTube 的页面只有标题和简介），
// 插件可以在 plugin.json 的 contributes.linkReaders 里认领几个网站：拖来的是这些网站的链接时，先问插件要「这一页的字」
// （读视频插件给概况和字幕），插件给不了（回 null、出错、超时）再照旧自己取。她回答的那一句照旧不能用工具。以后对外。

/** 一个插件最多认领几个网站。 */
export const PLUGIN_LINK_HOSTS_MAX = 10;
/** 插件给的字最多多少（多的截掉，和 Cirra 自己取网页一样）。 */
export const PLUGIN_LINK_TEXT_MAX = 20_000;
/** 等插件多久（它可能要先在气泡里问你一句）；过了照旧自己取。 */
export const PLUGIN_LINK_TIMEOUT_MS = 120_000;
/** 认领的网站怎么写：主机名，小写，至少两段（"youtube.com"）。也管它下面的子域名（www.youtube.com、m.youtube.com）。 */
export const PLUGIN_LINK_HOST = /^(?=.{3,100}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/** 插件读出来的「这一页」。title 写进给她的那句开头；text 是给她看的字（插件写清楚是什么，比如「下面是这个视频的字幕」）。 */
export interface PluginLinkPage {
  title?: string;
  text: string;
}

export interface PluginLinksHost {
  /** 拖来的链接交给插件读（接口 1.45）：plugin.json 的 contributes.linkReaders 里写认领哪些网站。 */
  readonly links: {
    /**
     * 拖来的是认领的网站的链接时调 fn（url 是完整的网址；signal 断了是等不及了，或者你按了取消）。
     * 回 null 是这个链接不归它管（比如 YouTube 的频道页），Cirra 照旧自己取。一个插件登记一个，再登记换掉前一个。回撤掉的。
     */
    onRead(fn: (url: string, signal: AbortSignal) => Promise<PluginLinkPage | null> | PluginLinkPage | null): () => void;
  };
}
