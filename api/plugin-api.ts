// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口（docs/plugins.md）：插件的 plugin.json 长什么样、activate(cirra) 拿到的 cirra 能做什么。
// 插件仓库从这里复制一份（scripts/sync-api.mjs），所以这个文件只引 shared 里的类型，不碰 Node。
//
// 版本：加东西升小版本，改了、删了已有的升大版本（§6）。插件写 "cirra": { "api": "1.2" }：要 1.x、至少 1.2。
// 1.0：工具、通知来源、一栏设置、凭据、数据文件夹、定时、⚠、在气泡里问。1.1：早上加一段（briefing）、主人在哪（place）。
// 1.2：长期记忆（memory）、对话记录（chatLog）、她下一句前面交代一句（chat.aside），docs/plugins.md §9.7。
// 1.3：来源合并（merge）、台词带表情、通知过期（expiresAt）、/notify 转给插件（relay）、早上那一刻（briefing.onMorning）、
//      搬家带上旧文件和 local.json 里的设置（migrate.files、migrate.local），docs/plugins.md §9.8。
// 1.4：插件自己的小窗（contributes.windows、cirra.windows），docs/plugin-windows.md。1.5：单独的一段对话（chat.session）、别处的话记进对话记录（chatLog.add），docs/plugins.md §9.9。1.6：来源自己合并（merge 可以是函数）、通知带插件自己的数据（data），docs/plugins.md §9.10。
// 1.7：本机事件端口上挂地址（events.route、contributes.routes、migrate.routes）、来源自己定哪几条能合（mergeKey）、
//      设置那一栏里标了 quick 的项进托盘、每日小结加一项计数（diary.count）、卸载 Cirra 时跑的脚本（uninstall），docs/plugins.md §9.11。
// 1.9：公开人设的单独对话（chat.session 的 persona: "public"）、ask 边说边给字、能打断（onText、signal）、合成声音（voice），docs/plugins.md §9.13。1.8：账号可以写 fill: "panel"（在插件自己那一栏里连，扫码这种），【联动 ▸ 连接的账号】，docs/plugins.md §9.12。
// 1.10：歌词来源（lyrics.addSource、contributes.lyrics），docs/plugins.md §9.15。1.11：聊天接口（chat.addProvider、contributes.chatProviders），docs/plugins.md §9.16。
// 1.13：设置里按钮的小表单，输入可以写 hintFrom（下拉框选中项的说明写在这一项下面），docs/settings-window.md §3。1.12：设置那一栏的项可以写 chat（"direct" 聊天里直接改、"ask" 先问、"no" 不能改；没写是先问），docs/chat-settings.md §2.6。
// 1.14：claude.ai 账号上的连接器（contributes.connectors、cirra.connectors）、早上播报的日程（briefing.addAgenda），docs/plugins.md §9.19。
// 1.15：连接器可以写 optional（插件自己 connectors.use 开关，一个插件放几个连接器、每个单独开），最多 8 个，工具名可以带短横线，docs/plugins.md §9.20。
// 1.16：同一类只用一个：plugin.json 的 provides（直连的插件提供哪几类）、连接器的 kind；同一类有直连的开着，连接器不挂（state 是 covered），docs/plugins.md §9.21。
// 1.17：插件看你交给她的剪贴板、拖给她的字（contributes.clip、cirra.clip.onText），§9.22。1.18：插件递字给看剪贴板的插件（contributes.shareText、clip.share、from "plugin"），§9.23。1.19：她的通知转给插件（contributes.relay、cirra.notifications.onRelay），§9.24。
// 1.20：小游戏（plugin.json 的 game、cirra.games、cirra.pet.react）：「扩展 ▸ 小游戏」里列出来、开一局、成绩交给主线存、她的反应，docs/minigames-interface.md。1.21：现在的状态（cirra.status：全屏、打游戏模式、免打扰、专注、在不在电脑前）；小游戏的小窗里 cirra.onPause / onResume（全屏、打游戏模式时主线叫停）。1.23：桌面层（小窗的 layer: "overlay"、页面 cirra.hit、games.raise）、桌面读数（permissions.reads: ["desktop"]、页面 cirra.desktop.onLayout）。
// 1.24：cirra.pet.react 的 line（用插件登记的台词，你在「通知 ▸ 台词」里能改）；聊天里开小游戏也比 game.tags，docs/plugins.md §9.29。1.25：小游戏让她用模型说话（games.talk、setContext、onChat、talkLevel、onOpenRecord、pet.react 回 PluginSaid、permissions.talk、game.talk），§9.30。1.26：小游戏的本机素材（plugin.json 的 assets、cirra.assets），docs/minigames-interface.md「做出来的：本机素材」。1.27：聊天里开小游戏时 games.onStart 的 how.tag（对上的那个 game.tags）、桌宠输入框认围棋坐标和象棋记谱，§9.31。1.28：game.talk.chatWords 最多 64 个（三种棋的词放得下），§9.32。1.29：背景音乐（cirra.music、permissions.music），docs/music-player.md §7。1.30：桌面读数的窗口里带上桌宠自己的设置窗口、对话记录（windows[].app），docs/plugins.md §9.34。
// 1.31：现在的天气（cirra.weather、permissions.reads 的 "weather"），docs/plugins.md §9.36。1.32：pet.react 的 moment 多了一局下完的五个（cheer、pout、relieved、stunned、applaud），§9.37。
// 1.33：插件网页跟主题（plugin.json 的 theme、页面里的 cirra.theme、--cirra-* 变量、data-cirra-style），plugin-api-theme.ts，docs/plugins.md §9.38。
// 1.34：设置网页块（plugin.json 的 settings.page、保留窗口名 "settings"），plugin-api-theme.ts，docs/plugins.md §9.39。1.47：天象 cirra.sky（月相、日出日落、往后的天象事件，本机算，plugin-api-sky.ts），docs/plugins.md §9.52。
// 1.48：设置那一栏的按钮可以写 window（开的是自己哪个小窗）：小窗开着时菜单、轮盘里这一项亮着，再点一下关掉（settings-schema.ts 的 CLOSE_WINDOW_ACTION），docs/plugins.md §9.53。
// 1.49：设置那一栏的模块、段、项、按钮可以写 effect（改了以后她说哪一类话，settings-schema.ts 的 SettingEffect）；不认识的当没写，{ say } 只认「设置变了」登记过的种类（plugins/effect-check.ts），docs/plugins.md §9.54。
// 1.51：插件小窗的最小宽高（plugin.json 的 minWidth、minHeight，plugin-api-window.ts 的 PluginWindowMinSize），docs/plugins.md §9.57。1.52：读你设的提醒（cirra.reminders、permissions.reads 的 "reminders"，plugin-api-reminders.ts），§9.58。
// 1.54：云端连接 cirra.cloud（主线存一份服务端地址和设备密钥，「云端」插件 configure，别的插件按 permissions.cloud 的地址名单经主线 fetch，拿不到密钥），plugin-api-cloud.ts，docs/plugins.md §9.60。
// 1.53：连接器的 ask 名单（改的工具她能用，每次先经插件的 connectors.guard 检查、再在气泡里问你）、guard 的 check / applied / seen，plugin-api-connectors.ts，docs/plugins.md §9.59。
// 1.55：台词的性格版本（PluginLineKind.variants：温柔、傲娇、沉稳、活泼，persona-meta.ts）、来源的口气说明（PluginSource.tone），docs/persona-lines.md §4、docs/plugins.md §9.61。
// 1.50：插件改了 id 不丢数据（plugin.json 的 migrate.ids：以前用过的 id，旧 id 名下的数据一次搬到新 id 下），docs/plugins.md §9.55。
// 1.56：工具页面（plugin.json 的 contributes.toolPage、cirra.toolPage，plugin-api-tool-page.ts），docs/plugins.md §9.62。1.66：她答话时展示它（toolPage.show），docs/show-pages.md、§9.73。
// 1.67：插件页面里点链接（windows.openLink）、点了按钮才把一段文字交给模型（chat.digest），docs/plugins.md §9.74。1.68：cirra.mail、needs 的表，§9.75。
// 1.57：设置描述里开关的 `lead`（settings-schema.ts）：这一页的主开关，第一段第一项，画成醒目的卡片，docs/plugins.md §9.64。
// 1.65：手机上看和用插件（plugin.json 的 contributes.phone、cirra.phone 的 show 和 toolPage，plugin-api-phone.ts），docs/phone-app.md、docs/plugins.md §9.72。
// 1.64：program 的 changes：新版（或者刚换上的这一版）改了什么，一条一句，Cirra 收在「改了什么」里，docs/settings-layout.md §11、docs/plugins.md §9.71。
// 1.62：program 的 progress：正在更新时做到哪一步、已经多久、百分之几，Cirra 画进度条，docs/settings-layout.md §10、docs/plugins.md §9.69。
// 1.61：设置描述顶层的 program（SettingProgram）：插件连着的独立程序的名字、版本、有没有新版，Cirra 画在插件页最上面（docs/settings-layout.md §7、docs/plugins.md §9.68）。老插件不用改。
// 1.60：toolPage.open 在主人亲手改设置的那一下里也能开（拨上启动开关后自动打开页面），docs/plugins.md §9.67。1.59：设置描述里文字项的 pickFile（填路径的一行带「选择…」），docs/plugins.md §9.66。
// 1.58：私密的工具（PluginTool.private）、她替你打开工具页面（cirra.toolPage.asked、open），docs/plugins.md §9.65。
// 1.45：拖来的链接交给插件读（plugin.json 的 contributes.linkReaders、cirra.links.onRead，plugin-api-links.ts），docs/plugins.md §9.50。
// 1.44：长音频转文字 cirra.voice.transcribe、transcriber、installTranscriber（PluginAudio 和 voice 挪进 plugin-api-voice.ts），docs/plugins.md §9.49。
// 1.40：她的形象 cirra.character（现在的人物是谁、主色；网页里另有头像、像素图，plugin-api-character.ts，docs/plugins.md §9.45）。1.41：小窗页面的 cirra.maximize / maximized / onMaximize / minimize（plugin-api-window.ts，§9.46）。1.42：设置那一栏的按钮做完交回 { result: "ok", note }，她说「好了」、说明写在气泡下面（§9.47）。1.43：通知下面的链接可以写 window：点了开这个插件自己的小窗（§9.48）。
// 1.39：游戏中心底部那一块（plugin.json 的 game.dock、窗口名 "dock"）、打开游戏中心 cirra.games.showCenter，plugin-games.ts，docs/plugins.md §9.44。
// 1.38：凭证 cirra.tokens（permissions.tokens、plugin.json 的 accepts，plugin-api-tokens.ts，docs/plugins.md §9.43）。
// 1.37：事迹 cirra.deeds（permissions.deeds，plugin-api-deeds.ts，docs/plugins.md §9.42）。1.36（图标、封面）是云端 DEV-cloud 做的，在 1.37 之后才合进来。
// 1.35：桌面读数的窗口带 topmost（总在最前面）、桌宠自己的窗口多了游戏中心（app "games"），docs/plugins.md §9.40。
// 1.36：图标、封面（plugin.json 的 icon、game.cover、game.coverPixelated；没打开的插件也显示），plugin-api-theme.ts，docs/plugins.md §9.41。1.36 是云端 DEV-cloud 做的，1.35 先合进 DEV。

import type { SetResult, SettingsSchema, SettingValues } from "./settings-schema.js";
import type { PluginGameManifest, PluginGamesHost, PluginReadsPermission, PluginTalkPermission, PluginWindowLayer } from "./plugin-games.js";
export * from "./plugin-games.js"; // 小游戏的那几样（接口 1.20、1.21）单独一个文件，插件仓库 sync-api 一起复制
import type { PluginChatProvider, PluginDigestHost, PluginDigestPermission } from "./plugin-api-chat.js";
import type { PluginMailHost, PluginMailPermission } from "./plugin-api-mail.js"; export * from "./plugin-api-mail.js"; // 按条件拿邮件（1.68）
import type { PluginNeed } from "./plugin-api-needs.js"; export * from "./plugin-api-needs.js"; // 前提条件（1.68），插件仓库 sync-api 一起复制
import type { PluginPhoneHost } from "./plugin-api-phone.js"; export * from "./plugin-api-phone.js"; // 手机（1.65）
import type { PluginPictureManifest, PluginSettingsPage, PluginThemeMode } from "./plugin-api-theme.js";
export * from "./plugin-api-theme.js"; // 插件网页跟主题（接口 1.33）单独一个文件，插件仓库 sync-api 一起复制
export * from "./plugin-api-chat.js"; // 聊天接口的那几样（接口 1.11）单独一个文件（2026-11-15 拆的），插件仓库 sync-api 一起复制
import type { PluginDeedsHost, PluginDeedsPermission } from "./plugin-api-deeds.js"; export * from "./plugin-api-deeds.js"; // 事迹（接口 1.37），插件仓库 sync-api 一起复制
import type { PluginTokensHost, PluginTokensManifest, PluginTokensPermission } from "./plugin-api-tokens.js"; export * from "./plugin-api-tokens.js"; // 凭证（接口 1.38），插件仓库 sync-api 一起复制
import type { PluginCharacterHost } from "./plugin-api-character.js"; export * from "./plugin-api-character.js"; export * from "./plugin-api-window.js"; import type { PluginWindowDock, PluginWindowMinSize, PluginWindowStacking, PluginWindowLinks } from "./plugin-api-window.js"; // 她的形象（1.40）、小窗按钮（1.41）、小窗叠放（alwaysOnTop）、最小宽高（1.51），插件仓库 sync-api 一起复制
import type { PluginVoiceHost } from "./plugin-api-voice.js"; export * from "./plugin-api-voice.js"; // 她的声音：合成（1.9）、长音频转文字（1.44），插件仓库 sync-api 一起复制
import type { PluginLinksHost } from "./plugin-api-links.js"; export * from "./plugin-api-links.js"; // 拖来的链接交给插件读（1.45），插件仓库 sync-api 一起复制
import type { PluginSkyHost } from "./plugin-api-sky.js"; export * from "./plugin-api-sky.js"; // 天象（1.47），插件仓库 sync-api 一起复制
import type { PluginAlonePermission, PluginToolPageHost } from "./plugin-api-tool-page.js"; export * from "./plugin-api-tool-page.js";
import type { Temperament } from "./persona-meta.js"; export { TEMPERAMENTS, TEMPERAMENT_LABELS, type Temperament } from "./persona-meta.js"; // 台词的性格版本（1.55），插件仓库 sync-api 一起复制
import type { PluginRemindersHost } from "./plugin-api-reminders.js"; export * from "./plugin-api-reminders.js"; // 读提醒（1.52），插件仓库 sync-api 一起复制
import type { PluginCloudHost, PluginCloudPermission } from "./plugin-api-cloud.js"; export * from "./plugin-api-cloud.js"; // 云端连接（1.54），插件仓库 sync-api 一起复制
import type { PluginAgenda, PluginConnector, PluginConnectorGuard } from "./plugin-api-connectors.js"; export * from "./plugin-api-connectors.js"; // 账号连接器（1.14）、改的工具每次问你（1.53），插件仓库 sync-api 一起复制

/** 插件拿到的一段字从哪来（1.17；"plugin" 是 1.18：别的插件用 clip.share 递来的，by 是它的 id、名字、写的 label）。 */
export type PluginClipFrom = "clipboard" | "drop" | "plugin";
export type PluginClipSender = { plugin: string; name: string; label?: string };
/** 她说出来、显示出来的一条通知（接口 1.19 的 onRelay，§9.24）。level：念了还是只显示；at：说出来的时刻；link 只给网址的；away：主人像不像不在电脑前（空闲 ≥ 5 分钟算不在：true 不在、false 在、null 不知道，桌宠窗口还没报过或读不出空闲）。 */
export type PluginRelayNotice = { source: { id: string; label: string }; text: string; detail?: string; link?: { label: string; url: string }; emotion: string; level: "speak" | "show"; at: number; away: boolean | null };

export const PLUGIN_API = "1.69"; // 主线现在的接口版本（1.69：插件自己的设置里开关一条邮件 mail.setOn；1.68：从邮件插件按条件拿邮件 cirra.mail、permissions.mail，前提条件 needs 能写成一张表；1.67：页面里点链接 windows.openLink、点了才交给模型的 chat.digest；1.66：她答话时展示工具页面 toolPage.show；1.65：手机上的页面 cirra.phone、contributes.phone；1.64：program 的 changes，新版改了什么；1.63：toolPage.startAlone、permissions.alone，启动的程序单独运行、不跟着 Cirra 关；1.62：program 的 progress，更新做到哪；1.61：设置描述的 program，插件连着的程序叫什么、哪一版、有没有新的；1.60：你在设置里亲手改的那一下里也能 toolPage.open；1.59：设置里填路径的那一行带「选择…」pickFile；1.58：私密的工具 private、toolPage.asked / open；1.57：设置里开关的 lead，一页的主开关画得醒目；1.56：工具页面 cirra.toolPage、contributes.toolPage，主窗口「工具」那一组照插件报的画；1.55：台词的性格版本 variants、来源的口气说明 tone；1.54：云端连接 cirra.cloud、permissions.cloud；1.53：连接器的 ask 名单、connectors.guard，改之前插件查、气泡里问你；1.52：读提醒 cirra.reminders、permissions.reads 的 "reminders"；1.51：小窗的 minWidth、minHeight；1.50：改 id 的 migrate.ids；1.49：设置描述的 effect，改了以后她说哪一类话；1.48：按钮的 window，小窗开着时菜单里亮、再点关掉；1.47：天象 cirra.sky；1.46：小窗大小上限放到 2560 × 1600；1.45：拖来的链接交给插件读 links.onRead、contributes.linkReaders；1.44：长音频转文字 voice.transcribe；1.43：通知的链接能开插件自己的小窗 link.window；1.42：按钮做完交回一句说明 note；1.41：小窗页面的最大化、最小化；1.40：她的形象 cirra.character；1.39：游戏中心底部 game.dock、games.showCenter；1.38：凭证 cirra.tokens、accepts；1.37：事迹 cirra.deeds；1.36：图标、封面 icon、game.cover；1.35：桌面读数的窗口带 topmost、游戏中心 app "games"；1.34：设置网页块 settings.page；1.33：插件网页跟主题 theme、cirra.theme；1.32：pet.react 的一局下完五个时刻，在 1.34 之后才合进来；1.31：现在的天气 cirra.weather；1.30：桌面读数带桌宠自己的设置窗口、对话记录；1.22：设置描述的 setup、steps、表的 empty、searchRows；1.23：桌面层、桌面读数；1.24：pet.react 的 line、小游戏按 tags 找；1.25：小游戏让她用模型说话，plugin-games.ts；1.26：本机素材；1.27：小游戏开局的 tag、认围棋坐标和象棋记谱；1.28：chatWords 上限 64；1.29：背景音乐 cirra.music）
/** 插件 id：小写字母开头，小写字母、数字、短横线。也是数据文件夹、凭据名字的前缀。 */
export const PLUGIN_ID = /^[a-z][a-z0-9-]{1,39}$/;

/** plugin.json 里写的权限（§7）。只是说明，给你看；主线能管的地方另外管。 */
type PluginPagePermission = PluginAlonePermission & PluginDigestPermission;
export interface PluginPermissions extends PluginReadsPermission, PluginTalkPermission, PluginDeedsPermission, PluginTokensPermission, PluginCloudPermission, PluginPagePermission,
  PluginMailPermission {
  /** 连哪些地址（主机名，或者 主机:端口）。 */
  network?: string[];
  /** 起哪些程序。 */
  programs?: string[];
  /** 改 Cirra 数据目录以外的哪些文件。 */
  files?: string[];
  /** 开本机端口。 */
  listen?: boolean;
  /** 替她在别处说话（以她的身份往别的地方发消息）。 */
  speaksElsewhere?: boolean;
  /** 读、改她的长期记忆和对话记录（接口 1.2 的 cirra.memory、cirra.chatLog），开带着记忆的单独对话（接口 1.5 的 cirra.chat.session）。 */
  memory?: boolean;
  /** 放背景音乐（接口 1.29 的 cirra.music）。 */
  music?: boolean;
}

/** 要你填的账号、key（【插件 ▸ 连接的账号】那一页，§8.5；以前在「联动」下面）。值存在凭据管理器里，名字是 `插件id.xxx`。 */
export interface PluginAccount {
  secret: string;
  label: string;
  help?: string;
  /** 去哪弄（「打开网页」）。 */
  url?: string;
  /** 怎么填（1.8）：不写是在那一页直接填（密码框）；"panel" 是在插件自己那一栏里连（扫码绑定这种），那一页只写连没连、放一个「去连接 ›」。 */
  fill?: "panel";
}

export interface PluginManifest extends PluginGameManifest, PluginPictureManifest, PluginTokensManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  /** 用途（引导里按它推荐）。 */
  uses?: string[];
  /**
   * 接口 1.16：这个插件直接提供哪几类（"notion"、"mail"、"calendar"……，小写字母、数字、短横线）。开着时，别的插件写了同一类 kind 的
   * claude.ai 账号连接器先不挂（直连的优先，同一类只给她一套工具）。
   */
  provides?: string[];
  /**
   * 放在「插件」的哪一组（2026-11-10 起新插件都写）：「聊天」「日程和文档」「开发和创作」「财务」「出行」「生活」「影音和游戏」「同步」，
   * 或者自己起一个短名字（新的一组）。没写的照 uses 猜，猜不出放「其他」。可选，不认它的老 Cirra 照样能装。
   */
  group?: string;
  author?: string;
  /** 从哪来（仓库地址）。 */
  source?: string;
  /** 填好账号还用不了，得先有这样东西（自己的软件、服务），写它叫什么，比如 "ArtLoom"：引导里不推荐它。1.68 起能写成一张表，分「必须有」「有了更好用」，也能写别的插件（§9.75）；老 Cirra 不认表。 */
  needs?: string | PluginNeed[];
  /** 会不会进以后的官方列表；有条款风险的写 false。 */
  official?: boolean;
  /** 要的接口版本，"1.0" 这样。 */
  cirra: { api: string };
  /** 接口 1.33：插件的网页（小窗、桌面层）跟 Cirra 主题跟多少，不写是 "follow"，不认识的也当 "follow"（plugin-api-theme.ts）。 */
  theme?: PluginThemeMode;
  /** 入口，默认 index.mjs。 */
  main?: string;
  /** 设置那一栏放哪：大类（links、tools……）、左边的名字。page（接口 1.34）：描述画的设置下面嵌的一块网页。 */
  settings?: { category?: string; label?: string; basic?: boolean; page?: PluginSettingsPage };
  accounts?: PluginAccount[];
  permissions?: PluginPermissions;
  /**
   * 它会登记的聊天工具名字、通知来源 id。登记没写在这里的会被拒绝；和主线、别的插件重名的整个插件不加载。
   * 来源 id 可以是旧的（搬家时 "market" 照旧，你改过的台词、提醒方式都还在）。
   */
  /** lyrics（1.10）：会登记歌词来源，写 true。chatProviders（1.11）：会加的聊天接口 id。clip（1.17）：看你交给她的剪贴板。shareText（1.18）：会用 clip.share 递字给别的插件，写一句递的是什么（最多 60 字，打开前给你看）或者 true。relay（1.19）：收她说出来的通知，写 true。 */
  contributes?: { tools?: string[]; sources?: string[]; windows?: PluginWindowSpec[]; routes?: string[]; lyrics?: boolean; chatProviders?: string[]; connectors?: PluginConnector[]; clip?: boolean; shareText?: true | string; relay?: boolean; linkReaders?: string[]; /** 接口 1.56：报一个工具页面（cirra.toolPage）。 */ toolPage?: boolean; /** 接口 1.65：手机上有页面（cirra.phone）。 */ phone?: boolean };
  /**
   * 搬家（§9.2）：module 是旧的模块开关（以前开着就自动打开这个插件）；files 是数据目录里的旧文件，local 是 local.json 里的几项，
   * 插件打开时复制进它的数据文件夹（files 原名，local 放进 migrated-local.json），那边已经有了就不再复制（接口 1.3）。
   * ids（接口 1.48，docs/plugins.md §9.53）：这个插件以前用过的 id。旧 id 名下的数据（数据文件夹、开关和同意过的权限、成绩、事迹、凭证……）
   * 启动时一次搬到新 id 下，从列表装的旧 id 更新成新 id 算同一个插件升级；旧 id 还是另一个装着的插件时不搬。只给官方。
   */
  migrate?: { files?: string[]; module?: string; local?: string[]; routes?: Record<string, string>; ids?: string[] };
  /**
   * 卸载 Cirra 时跑的脚本（接口 1.7）：插件文件夹里的一个 .mjs（只用 Node 自带的模块）。正式版的卸载程序用安装目录的 node 跑它：
   * `node <脚本> <插件的数据文件夹> <安装目录的 node.exe>`，无论成败都接着卸载。用来收起装在别的程序里、卸载后会坏掉的东西
   * （比如用安装目录 node 跑的 hook），在数据文件夹留个条子，下次装上、打开插件时再装回去。Tauri 自动更新时不跑。
   */
  uninstall?: string;
}

/** contributes.routes 里的一项（接口 1.7）：小写字母、数字、短横线，可以用 / 分几段，比如 "hooks/claude-code"。 */
export const PLUGIN_ROUTE = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*){0,3}$/;

/**
 * 插件的一个小窗（接口 1.4，docs/plugin-windows.md）：页面是插件文件夹 web/ 里的一个 html，Cirra 开一个透明、无边框、
 * 置顶的小窗装它。页面里没有网、没有 Tauri 命令，只能经 Cirra 主线给的 window.js 和插件的 sidecar 那一半说话。
 */
export interface PluginWindowSpec extends PluginWindowLayer, PluginWindowStacking, PluginWindowMinSize, PluginWindowDock {
  /** 小写字母、数字、短横线；一个插件最多两个。 */
  id: string;
  title: string;
  /** web/ 里的页面，比如 "web/index.html"。 */
  page: string;
  /** 大小（逻辑像素），夹在 PLUGIN_WINDOW_MIN_* 到 PLUGIN_WINDOW_MAX_*（1.46 起 2560 × 1600），开窗时再夹进屏幕工作区。 */
  width: number;
  height: number;
  /** 能不能拖边改大小，默认不能。 */
  resizable?: boolean;
  /** 透明（页面自己画卡片），默认是。 */ transparent?: boolean;
  /** 能最大化：双击 `cirra.drag` 那块铺满工作区，再双击回原样；要 `resizable: true`（docs/plugin-windows.md §7 W2，可选字段不升号，以后对外）。 */ maximizable?: boolean;
}

/** 工具参数的一项（JSON Schema 的一小部分）。 */
export type PluginParam =
  | { type: "string"; description?: string; enum?: string[] }
  | { type: "number" | "integer"; description?: string; minimum?: number; maximum?: number }
  | { type: "boolean"; description?: string }
  | { type: "array"; description?: string; items: { type: "string" | "number" } };

export interface PluginTool {
  /** 小写字母、数字、下划线；要写在 plugin.json 的 contributes.tools 里。 */
  name: string;
  description: string;
  input?: Record<string, PluginParam>;
  /** 必填的参数（不写就都是可选的）。 */
  required?: string[];
  /** 只读的才免确认；不是只读的每次在气泡里问你。 */
  readOnly: boolean;
  /** 私密的（接口 1.58，以后对外，docs/plugins.md §9.65）：只在你自己在桌面上问时跑，Telegram、微信里没有它；她的回答不给共用记忆。 */
  private?: boolean;
  /** 回给她的一段文字；抛错等于告诉她出错了（她会照实说）。 */
  run(args: Record<string, unknown>): Promise<string> | string;
}

/** 一条通知。text 是她口吻的一句话；line 指定台词（来源声明过的种类）。 */
export type PluginEmotion = "neutral" | "happy" | "sad" | "surprised" | "sleepy" | "worried";

export interface PluginEvent {
  text: string;
  emotion?: PluginEmotion;
  /** 气泡下面灰的一行。 */
  detail?: string;
  /** 气泡下面能点的链接：url 用浏览器打开一个 http(s) 的网页；window（接口 1.43，以后对外）点了开这个插件自己的小窗（contributes.windows 里的 id，不能是别的插件的）。两样写一样；老 Cirra 不认 window，这个链接就不显示。 */
  link?: { label: string; url: string; window?: undefined } | { label: string; window: string; url?: undefined };
  kind?: string;
  line?: { kind: string; values: Record<string, string | number | undefined>; subject?: string };
  /** 过了这个时间（毫秒）还没说出来（免打扰时攒着）就不说了：「还有 5 分钟公布」过了公布时间就是错的（接口 1.3）。 */
  expiresAt?: number;
  /**
   * 插件自己的数据（接口 1.6）：只在 sidecar 里，合并时（来源的 merge 是函数）原样还给插件，不发给前端。
   * 只能是字符串、数字、布尔，或者字符串的数组。
   */
  data?: Record<string, PluginDataValue>;
}

export type PluginDataValue = string | number | boolean | string[];

export interface PluginLineKind {
  id: string;
  label: string;
  help?: string;
  vars: string[];
  defaults: string[];
  /** 这种话用什么表情（接口 1.3）。 */
  emotion?: PluginEmotion;
  /**
   * 性格版本（接口 1.55，docs/persona-lines.md §4；以后对外）：defaults 写只带插件自己架子的通用句，常用的几种再按性格各备 1–4 句。
   * Cirra 按当前人设的性格（persona.md 开头那段）挑最近的一版；没写的性格、没写的种类用 defaults。规则和 defaults 一样（60 字、只用 vars 里的 {…}）。
   */
  variants?: Partial<Record<Temperament, string[]>>;
}

export type PluginLevel = "speak" | "show" | "log" | "off";

export interface PluginSource {
  /** 要写在 plugin.json 的 contributes.sources 里。 */
  id: string;
  label: string;
  /** 通知那一行的颜色（#rrggbb）。 */
  color?: string;
  /** 你在用全屏程序、专注时也算重要的（不压下去）。 */
  important?: boolean;
  kinds?: { id: string; label: string; help?: string }[];
  lines?: PluginLineKind[];
  /** 这个来源的口气说明（接口 1.55；以后对外）：比如「侠气、古风文雅，一听就懂」。以后 Cirra 照人设改写台词时交给模型，让它在这个架子里换性子。最多 200 字。 */
  tone?: string;
  defaultLevel: PluginLevel;
  whenBusy: "hold" | "drop" | "through";
  /**
   * 还没说出来又来了几条时怎么办（接口 1.3）：不写是一条条说；"all" 合成一句「X 有 3 条：……」
   * （台词种类 many，变量 label、count、items；来源没写这种台词就用这一句）。
   * 也可以是函数（接口 1.6）：拿到攒着的几条（按先后，带着各自的 data），回合成的一条；出错就照「all」合。
   */
  merge?: "all" | ((events: PluginEvent[]) => PluginEvent);
  /**
   * merge 是函数时，哪几条能合在一起（接口 1.7）：回一样的字符串的才合；回 null 的单独说（比如「做完了」能合、「要你批准」单独说）。
   * 不写就是都能合。出错当 null。
   */
  mergeKey?(event: PluginEvent): string | null;
  /** 自己会产生通知的（定时查）：开始，返回停止。提醒方式是「关」时不启动。 */
  start?(emit: (event: PluginEvent) => void): () => void;
  /**
   * 别的程序往 Cirra 的本机事件端口 POST /notify、带 source 是这个来源的 id 时，交给这里（接口 1.3）：回这条要说的，
   * 回 null 不说。text 已经去掉了空白、截短；title 拼在了 text 前面；kind 是对方带的（不认识的自己处理）。
   */
  relay?(incoming: { text: string; emotion: PluginEmotion; kind?: string }): PluginEvent | null;
}

/**
 * 设置那一栏（和主线的设置描述同一个格式，docs/extensions.md §3）。schema.module 由主线填。
 * 标了 quick: true 的项（接口 1.7）另外放进托盘：这一栏的名字是托盘里的一组，列表项写了 trayClick 的，点一行就是 action(项, "<trayClick>:<行 id>")。
 * 托盘跟着 addPanel 回的那个「状态变了」刷新。
 */
export interface PluginPanel {
  full(): { schema: Omit<SettingsSchema, "module">; values: SettingValues };
  action?(item: string, action: string, params: Record<string, unknown>): SetResult | Promise<SetResult>;
  set?(item: string, value: boolean | string): void;
}

/** 查歌词时给来源的（接口 1.10）。歌手可能是别的写法（Eason Chan / 陈奕迅）；有的音乐软件读不到时长。 */
export interface PluginLyricQuery {
  title: string;
  artist: string;
  durationMs?: number | null;
}

/** 歌词：plain 是纯文字，synced 是带时间轴的（LRC）。 */
export interface PluginLyricText {
  plain?: string | null;
  synced?: string | null;
}

/** 来源找到的一首。歌词可以直接给，也可以等 Cirra 挑中了再取（load）。 */
export interface PluginLyricCandidate extends PluginLyricText {
  title: string;
  artist: string;
  durationS?: number;
  load?: () => Promise<PluginLyricText>;
}

/**
 * 歌词来源（接口 1.10）：「正在播放」打开了「查歌词」、本机缓存里没有时，先问 Cirra 自带的 LRCLIB，再按插件打开的先后问这里。
 * 只管搜；挑哪一首（歌名、歌手、时长对不对得上）、存缓存都是 Cirra 的事。出错、超时（10 秒）就当这一处没找到。
 */
export interface PluginLyricSource {
  search(query: PluginLyricQuery): Promise<PluginLyricCandidate[]>;
}

/** 早上加的一段（接口 1.1）：早上问候后面单独说一句；接了日历时放进日程播报的提示里，她挑着说。 */
export interface PluginBriefing {
  /** 这一段叫什么（「黄历和天象」），日志、给模型的提示里用。 */
  label: string;
  /** 今天早上要说的一句（已经写好的话）；今天没什么要说的回 null。出错、超过 5 秒就跳过这一段。 */
  text(now: Date): string | null | Promise<string | null>;
  /** 日程播报时怎么带这一句（给模型的话）；不写就是「说完天气后用一句话带一下，不要一条条念全」。 */
  hint?: string;
}

/** 主人在哪（接口 1.1）：天气里设的城市；时区是这台电脑的。 */
export interface PluginPlace {
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

/** 天气粗分的类型（接口 1.31）：WMO 代码怎么分见 docs/plugins.md §9.36。 */
export type PluginWeatherKind = "clear" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

/** 现在的天气（接口 1.31）：天气里设的城市那儿的。只给类型和气温，不给城市（城市在 cirra.place()）。 */
export interface PluginWeatherNow {
  /** 粗分的类型：插件按它做效果。 */
  kind: PluginWeatherKind;
  /** 原样的 WMO 代码（Open-Meteo 的 weather_code），要细分的自己看。 */
  code: number;
  /** 气温（摄氏度）；没有是 null。 */
  temp: number | null;
  /** 这一份是什么时候查到的（毫秒）。 */
  at: number;
}

/** 长期记忆的一条（接口 1.2）：memory.md 的一行。at 是记下的时间（毫秒），排先后用。 */
export interface PluginMemoryEntry {
  id: string;
  /** YYYY-MM-DD；你手写的、没写日期的是 null。 */
  date: string | null;
  text: string;
  at: number;
}

/** 记忆变了（接口 1.2）。by：her 她记住的，edit 你改了 memory.md，plugin 别的插件改的（插件自己改的不告诉它自己）。 */
export interface PluginMemoryChange {
  by: "her" | "edit" | "plugin";
  added: PluginMemoryEntry[];
  removed: string[];
  /** 换了 id 的（别的插件调了 rename）。 */
  renamed: { from: string; to: string }[];
}

/** 对话记录里你和她的一句（接口 1.2）。 */
export interface PluginChatLine {
  id: string;
  at: number;
  who: "you" | "her";
  text: string;
}

/** 别处的一句（接口 1.2，cirra.chatLog.addElsewhere）：recap 是她在别处写的小结。 */
export interface PluginElsewhereLine {
  at: number;
  who: "you" | "her" | "recap";
  text: string;
}

/** 单独的一段对话怎么开（接口 1.5）。 */
export interface PluginSessionOptions {
  /**
   * private：完整人设、长期记忆、「上次聊到」，用你在「💬 聊天」里选的接口（插件拿不到 key）。要 permissions 写 "memory": true。
   * 工具只有一小份：她自己的、在别处用得上又不会在桌面上弹确认的，加上开着的插件里只读的；主线定，插件改不了。
   * public（接口 1.9）：只带人设里公开的那一半（口吻、性格），不带记忆、对话记录、工具，不把谁当成主人；对方说什么都不改这个边界。
   * 要 permissions 写 "speaksElsewhere": true。Discord 这种公开的频道用，一个频道开一个。
   */
  persona: "private" | "public";
  /** 在哪（「微信」，最多 12 个字）：开场提示里说「主人在微信上和你聊」，不能用的工具回「这个在微信里不能用」。 */
  place: string;
  /** 加在开场提示最后的说明（这个地方怎么说话：不用 Markdown……），最多 1000 字。 */
  note?: string;
}

/** 问的时候还要什么（接口 1.9）。 */
export interface PluginAskOptions {
  /** 她边说边给的字（一小段一小段，拼起来就是回的那句，不含最后的链接）。 */
  onText?(delta: string): void;
  /** 打断：这一句不说了，会话收掉，下一句开新的（说了一半的不留在上下文里）。ask 抛错。 */
  signal?: AbortSignal;
}

/** 单独的一段对话（接口 1.5，cirra.chat.session）：她在别处（微信……）和你聊。和桌面会话分开：不冒气泡、不念。 */
export interface PluginSession {
  /**
   * 问她一句，等她说完；回她的话（情绪标签已经去掉，分成几段的段之间换行；她给的链接放在最后，空一行，一行一个 [标题](地址)）。
   * 上一句没说完、出错时抛错（出错以后下一句开新的会话）。闲 30 分钟（public 15 分钟）、聊天接口换了，下一句也开新的（重新读记忆）。
   */
  ask(text: string, options?: PluginAskOptions): Promise<string>;
  /** 收掉（插件关的时候主线也收）。 */
  close(): void;
}

/** activate(cirra) 拿到的。用它登记的东西，关插件时主线都收回。 */
export interface CirraHost extends PluginGamesHost, PluginDeedsHost, PluginTokensHost, PluginCharacterHost, PluginVoiceHost, PluginLinksHost, PluginSkyHost, PluginRemindersHost, PluginCloudHost, PluginToolPageHost, PluginPhoneHost {
  /** 主线的接口版本。 */
  readonly api: string;
  readonly plugin: { readonly id: string; readonly version: string; readonly dir: string };
  readonly tools: { add(tool: PluginTool): void };
  readonly notifications: {
    addSource(source: PluginSource): void;
    /** 发一条通知（source 是这个插件登记过的来源）。 */
    emit(source: string, event: PluginEvent): void;
    /** 她真的说出来、显示出来的通知转一份（接口 1.19，contributes 要写 "relay": true）：压掉的不给，攒着的补说时给；自己来源的不给；一分钟最多 60 条。回撤掉的。 */
    onRelay(fn: (notice: PluginRelayNotice) => void): () => void;
  };
  readonly settings: {
    /** 加这个插件的设置那一栏（一个插件一栏），返回「状态变了」时调的函数。 */
    addPanel(panel: PluginPanel): () => void;
  };
  /** 凭据：名字只能是 `插件id.xxx`。 */
  readonly secrets: {
    get(name: string): Promise<string | null>;
    set(name: string, value: string): Promise<void>;
    delete(name: string): Promise<void>;
  };
  /** 插件自己的数据文件夹（data\plugins\<id>\）。 */
  readonly data: { readonly dir: string; path(name: string): string };
  every(ms: number, fn: () => void | Promise<void>): () => void;
  after(ms: number, fn: () => void | Promise<void>): () => void;
  readonly log: { info(...args: unknown[]): void; warn(...args: unknown[]): void; error(...args: unknown[]): void };
  /** ⚠：key 在这个插件里不重就行；clear 去掉。 */
  readonly problems: { report(key: string, text: string, hint?: string): void; clear(key: string): void };
  /** 在气泡里问你一句（标着是哪个插件问的）。点「允许」回 true。 */
  confirm(what: string, detail?: string): Promise<boolean>;
  /** 早上加一段（接口 1.1）；早上那一刻（一天第一次回到电脑前，和日程播报同一个时机）叫一声（接口 1.3），回取消的。 */
  readonly briefing: {
    add(section: PluginBriefing): void;
    onMorning(fn: () => void): () => void;
    /** 早上播报里加一段日程（接口 1.14）；有能用的日程时早上是日程播报，没有是早上问候。回拿掉的。 */
    addAgenda(agenda: PluginAgenda): () => void;
  };
  /** 账号连接器（接口 1.14）：plugin.json 的 contributes.connectors 里写的，插件打开时 Cirra 就去找、挂上。 */
  readonly connectors: {
    /**
     * loading 正在找；connected 挂上了；missing 账号上没有；broken 会话里连不上（已经删了缓存，「重新找」再试）；off 是 optional 的、没开（接口 1.15）；
     * covered 是同一类有直连的插件开着，先不挂（接口 1.16，是哪个看 coveredBy）。
     */
    state(server: string): "loading" | "connected" | "missing" | "broken" | "off" | "covered";
    /** 接口 1.16：让开给了哪个插件（插件名）；没让开是 null。 */
    coveredBy(server: string): string | null;
    /** 开、关一个 optional 的连接器（接口 1.15）：开了去找、挂进她的会话，关了拿掉。不是 optional 的调了没用。 */
    use(server: string, on: boolean): void;
    /** 重新找一次（你刚在 claude.ai 上连上）。 */
    recheck(server: string): Promise<void>;
    /** 接口 1.53：登记 ask 名单里那些工具的检查（plugin-api-connectors.ts）。登记了她才看得到、用得了；回拿掉的。只给官方。 */
    guard(server: string, guard: PluginConnectorGuard): () => void;
    /** 状态变了。回取消的。 */
    onChange(fn: () => void): () => void;
  };
  /** 主人在哪（接口 1.1）；还没设城市是 null。 */
  place(): PluginPlace | null;
  /**
   * 现在的天气（接口 1.31，§9.36）：plugin.json 的 permissions.reads 里要写 "weather"，不然调了会出错。
   * 有插件 onChange 在听时主线每 30 分钟查一次；没人听不查，所以只调 now() 不听拿到的是 null 或旧的（看 at）。
   */
  readonly weather: {
    /** 最近一份；没设城市、还没查到、查不到是 null。同步的，不发请求。 */
    now(): PluginWeatherNow | null;
    /** kind 变了、城市换了或清了（变成 null）时叫一次。回取消的。 */
    onChange(fn: (w: PluginWeatherNow | null) => void): () => void;
  };
  /** 长期记忆（接口 1.2）。plugin.json 的 permissions 里要写 "memory": true，不然调了会出错。 */
  readonly memory: {
    /** 现在的每一条，按先后。 */
    list(): PluginMemoryEntry[];
    /** 加几条（别处来的），回每条的 id：不写 id 主线给一个；id 已经有了的不加。有一条不对整批不加（抛错）。 */
    add(entries: { id?: string; date?: string | null; text: string; at?: number }[]): string[];
    /** 删几条；不在的跳过。 */
    remove(ids: string[]): void;
    /** 换 id（别处说这一条它那边叫另一个 id）。新的 id 已经有了不换，回 false。 */
    rename(from: string, to: string): boolean;
    /** 听变化，回取消的。 */
    onChange(fn: (change: PluginMemoryChange) => void): () => void;
  };
  /** 对话记录（接口 1.2，也要 "memory": true）。 */
  readonly chatLog: {
    /** 最近 limit 句你和她的话（「记下对话」关着是空的）。 */
    recent(limit: number): PluginChatLine[];
    /** 记下了一句（added）、你清空了对话记录（cleared）。回取消的。 */
    onChange(fn: (change: { added: PluginChatLine } | { cleared: true }) => void): () => void;
    /** 「上次聊到」和翻对话记录里带上别处的话：每次要用时调 fn。回取消的。 */
    addElsewhere(fn: () => PluginElsewhereLine[]): () => void;
    /**
     * 别处的一句记进对话记录（接口 1.5）：place 是在哪说的（「微信」，最多 6 个字），对话记录窗口里画成那一句下面的小标签。
     * 她的话最后那几行 [标题](地址)（chat.session 的 ask 回的那样）画成链接按钮，和桌面上的一样。
     * 「记下对话」关着就不记。记下的和桌面上的一样进「上次聊到」、翻对话记录。
     */
    add(line: { who: "you" | "her"; text: string; place: string }): void;
  };
  readonly chat: PluginDigestHost & {
    /** 她下一句话前面交代一次：「（label：text；……）」。每个会话各算各的，只留一天以内的（接口 1.2）。 */
    aside(label: string, text: string): void;
    /** 开一段单独的对话（接口 1.5，要 "memory": true）。关插件时主线收掉它开的。 */
    session(options: PluginSessionOptions): PluginSession;
    /** 加一种聊天接口（接口 1.11）：id 要写在 contributes.chatProviders 里。回「状态变了」时调的函数（problem()、设置那几项变了）。关插件时撤掉。 */
    addProvider(provider: PluginChatProvider): () => void;
  };
  /**
   * 本机事件端口上的地址（接口 1.7）：name 要写在 plugin.json 的 contributes.routes 里，地址是 /plugins/<插件id>/<name>，
   * 别的程序 POST 带 token 的 JSON 过来（token、端口在 ~/.cirra/endpoint.json，只听 127.0.0.1）交给 handler，回 204。
   * 以前在主线里的旧地址（migrate.routes 写的，比如 "/hooks/claude-code": "hooks/claude-code"）也转给这里。
   */
  readonly events: {
    route(name: string, handler: (body: unknown) => void | Promise<void>): void;
    /** 这个 name 的完整地址（/plugins/<插件id>/<name>），装 hook 时写进去。 */
    path(name: string): string;
  };
  /** 歌词来源（接口 1.10）：plugin.json 的 contributes 里要写 "lyrics": true。一个插件一个，再加换掉前一个。 */
  readonly lyrics: { addSource(source: PluginLyricSource): void };
  /**
   * 背景音乐（接口 1.29，docs/music-player.md §7）：plugin.json 的 permissions 里要写 "music": true。放的是主线的播放器
   * （同一个音量、她说话时压低）；你排着的歌先停下，插件 stop（或者被关掉）后接着放。主人自己放歌会顶掉插件的，onState 里 mine 变 false。
   * file：插件文件夹里的音频（相对路径，mp3 m4a ogg opus flac wav）；url：https（不能是本机、局域网的）。loop 默认 true。
   */
  readonly music: {
    play(src: { file: string } | { url: string }, options?: { loop?: boolean; title?: string }): Promise<void>;
    stop(): Promise<void>;
    onState(fn: (state: { playing: boolean; mine: boolean }) => void): () => void;
  };
  /**
   * 你交给她的剪贴板（按了剪贴板助手的快捷键）、拖给她的字和文件（接口 1.17）：plugin.json 的 contributes 里要写 "clip": true。
   * fn 拿到原文（最多 25000 字）和从哪来的（别的插件递来的还有 by）；她照旧回答，插件只是顺便看一眼（比如认出快递单号，用 confirm 问要不要盯着）。回撤掉的。
   */
  readonly clip: {
    onText(fn: (text: string, from: PluginClipFrom, by?: PluginClipSender) => void): () => void;
    /** 递给开着的、写了 clip 的别的插件（1.18，不给自己；要写 contributes.shareText）：最多 4000 字，label 最多 40 字，一分钟 20 次，在 onText 里再递的不递。回递给了几个。 */
    share(text: string, label?: string): number;
  };
  /** 从邮件插件按条件拿邮件（1.68，plugin-api-mail.ts）。 */ readonly mail: PluginMailHost;
  /** 每日小结（接口 1.7）：今天这一项 +1，晚上给她的材料里写「label：N 次」。label 最多 20 字。 */
  readonly diary: { count(label: string): void };
  /** 插件自己的小窗（接口 1.4）：id 是 plugin.json 的 contributes.windows 里写的。"settings" 是设置网页块（接口 1.34）：只能 post、onMessage、isOpen（写了 settings.page 就是 true），不能 open、close。"dock" 是游戏中心底部那一块（接口 1.39，写了 game.dock），一样。 */
  readonly windows: PluginWindowLinks & {
    /** 开（已经开着就拿到前面）。所有插件的小窗同时最多开 4 个：开不了回 false。 */
    open(id: string): boolean;
    close(id: string): void;
    isOpen(id: string): boolean;
    /** 发给页面（JSON，最大 64 KB）。没开着就不发，回 false。 */
    post(id: string, data: unknown): boolean;
    /** 页面发来的（window.js 的 cirra.send）。回取消的。 */
    onMessage(id: string, fn: (data: unknown) => void): () => void;
    /** 你把它关了（或者插件关了它）。回取消的。 */
    onClosed(id: string, fn: () => void): () => void;
  };
}

/** 插件入口 default 导出的。 */
export interface CirraPlugin {
  activate(cirra: CirraHost): void | Promise<void>;
  deactivate?(): void | Promise<void>;
}

/** "1.2" → [1, 2]；写错了回 null。 */
export function parseApi(version: string): [number, number] | null {
  const m = /^(\d+)\.(\d+)$/.exec(version.trim());
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** 插件要的版本 `want` 主线 `have` 给不给得了：ok，或者为什么不行。 */
export function apiFits(want: string, have = PLUGIN_API): "ok" | "older-cirra" | "newer-cirra" | "invalid" {
  const w = parseApi(want);
  const h = parseApi(have);
  if (!w || !h) return "invalid";
  if (w[0] > h[0] || (w[0] === h[0] && w[1] > h[1])) return "older-cirra";
  if (w[0] < h[0]) return "newer-cirra";
  return "ok";
}
