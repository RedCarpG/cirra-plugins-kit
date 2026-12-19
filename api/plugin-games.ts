// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-games.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里小游戏的那几样（接口 1.20、1.21、1.25、1.26、1.27、1.28、1.39，docs/minigames-interface.md）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。

import type { PluginEmotion } from "./plugin-api.js";

/**
 * 小游戏（接口 1.20）。stage：window 普通小窗；overlay 桌面上叠一层、wallpaper 放到图标后面（要接口 1.23，在那之前当普通小窗开）。
 * window：contributes.windows 里的哪个小窗，开一局就开它、关掉它就算不玩了。
 */
export interface PluginGameSpec {
  stage: "window" | "overlay" | "wallpaper";
  window: string;
  /** 玩一局多久（「零碎 + 2 分钟一局」），最多 30 字，列表里写着。 */
  minutes?: string;
  /** 最多 4 个，每个最多 8 字。 */
  tags?: string[];
  /** 休息提醒的气泡里多一个「玩一局」（你在「扩展 ▸ 小游戏」里能关）。 */
  breakRound?: boolean;
  /** 让她用模型说话的节奏（接口 1.25，要 permissions.talk）。 */
  talk?: PluginGameTalkSpec;
  /** 封面（接口 1.36）：web/ 里的一张 16:9 的 png / svg / webp，≤ 512 KB（PLUGIN_PICTURE_FILE、PLUGIN_COVER_MAX）。 */
  cover?: string;
  /** 封面是像素图：放大时用 image-rendering: pixelated，不糊。 */
  coverPixelated?: boolean;
  /** 游戏中心详情页钉在窗口底部的一块网页（接口 1.39，docs/plugins.md §9.44）。写错了丢掉、记一句警告，插件照样能打开。 */
  dock?: PluginGameDock;
}

// ── 游戏中心底部那一块（接口 1.39，docs/plugins.md §9.44、docs/game-center.md） ──
// 停在这个游戏的详情页时，窗口内容区底部钉着一块插件自己的网页（不随详情页卷动）。规则照设置网页块（plugin-api-theme.ts）：
// 页面引 /_/window.js，有 send / onMessage / setHeight / theme；插件这边当成一个叫 "dock" 的窗口（post / onMessage / isOpen）。

/** 底部那一块在插件那边的窗口名。contributes.windows 里叫这个的插件，game.dock 不认（丢掉、记警告）。 */
export const GAME_DOCK_WINDOW = "dock";
/** 高度（逻辑像素）：plugin.json 写的和页面 setHeight 都夹在这里面。 */
export const GAME_DOCK_MIN_HEIGHT = 80;
export const GAME_DOCK_MAX_HEIGHT = 480;
export const GAME_DOCK_DEFAULT_HEIGHT = 176;
/** 壳再夹到窗口内容区高度的这一份以内（窗口矮了详情页还看得见）。 */
export const GAME_DOCK_MAX_SHARE = 0.6;

/** plugin.json 的 game.dock：web/ 里的一个 .html，和一开始多高。 */
export interface PluginGameDock {
  file: string;
  height: number;
}

/** cirra.games.showCenter（接口 1.39）：同一个游戏两次之间至少隔多久（毫秒）。 */
export const SHOW_CENTER_EVERY_MS = 60_000;

/**
 * plugin.json 的 game.talk（接口 1.25）。写的是「适中」那一档，话多、安静主线换算。
 * pace：每局软上限 base + floor(进度 ÷ per)，unit turn 的进度是 talk 请求里的 turn，minute 是这局开了几分钟；不写 { base: 1, per: 8, unit: "turn" }。
 * gap：两次 normal 之间至少隔几手、几秒；不写 { turns: 4, seconds: 30 }（minute 的只看秒）。
 * chat：桌宠输入框聊天时带这局的局面（setContext 给的）；chatWords：这个游戏「像在问棋」的词，最多 64 个（1.28 起；以前 40）、每个最多 6 字。
 */
export interface PluginGameTalkSpec {
  pace?: { base: number; per: number; unit: "turn" | "minute" };
  gap?: { turns: number; seconds: number };
  chat?: boolean;
  chatWords?: string[];
}

/** 会往聊天接口发什么（接口 1.25，PluginPermissions 继承它）：最多 40 字，打开插件前给你看；没写的插件调 talk、setContext 出错。 */
export interface PluginTalkPermission {
  talk?: string;
}

/** 让她说一句的那一刻是哪一种（接口 1.25）。opening、moment、ending 是她自己开口；asked、hint、review 是你要的。 */
export type PluginTalkKind = "opening" | "moment" | "asked" | "hint" | "review" | "ending";
export const PLUGIN_TALK_KINDS: readonly PluginTalkKind[] = ["opening", "moment", "asked", "hint", "review", "ending"];

/** 叫她说一句（接口 1.25 的 cirra.games.talk）。长度超了的截掉。 */
export interface PluginTalkRequest {
  kind: PluginTalkKind;
  /** moment 的轻重：must 一定说（只受每局硬上限和每天上限），normal 看间隔和软上限。默认 normal；别的 kind 不看。 */
  weight?: "must" | "normal";
  /** 这一局下到第几手（双方都算，从 0 起）。按手算的游戏必填。 */
  turn?: number;
  /** 现在的局面（游戏写的文字），最多 4000 字。 */
  state: string;
  /** 刚发生了什么、算法的判断，最多 600 字。 */
  event: string;
  /** 你的原话（asked 必填），最多 200 字。 */
  question?: string;
  /** 这一句要怎么说，最多 200 字。 */
  style?: string;
  /** 最多多少字，默认 60，最多 200。 */
  maxChars?: number;
  /** 叫不了模型时说哪句台词（pet.react 的 line，或者一句 say），没有就不说。 */
  fallback?: PluginReactionLine | { say: string };
  /** 先垫一句的台词；不写用主线「接话」那句，false 不垫。opening、ending 不垫；windowOnly 的不冒桌面气泡、只给一段空的 onText。 */
  filler?: PluginReactionLine | false;
  emotion?: PluginEmotion;
  /** 只在小窗里显示，不冒桌面气泡（念照桌面的规矩）。默认 asked、hint、review 是 true，别的 false。 */
  windowOnly?: boolean;
  /** 新说出来的字（一段段，不是整段；先垫话时给一段空的）。最后以 done 的 text 为准（截过、去掉了 Markdown）。 */
  onText?(delta: string): void;
}

/**
 * 为什么没叫模型（接口 1.25）：gap 离她上次开口太近；soft 过了这局的软上限；limit 每局硬上限、每分钟上限；day 今天的用完了；
 * rate 你问得太快（5 秒内第二次）；busy 被同一种新的顶掉、或者你在桌面上开口了；quiet 全屏、打游戏模式、不在电脑前；
 * off 你关了「让她用模型说话」；error 聊天接口出错或超时（12 秒）；noProvider 聊天接口现在用不了。
 */
export type PluginTalkSkip = "gap" | "soft" | "limit" | "day" | "rate" | "busy" | "quiet" | "off" | "error" | "noProvider";

export type PluginTalkResult =
  | { status: "said"; text: string }
  /** 说了 fallback 台词：text 是实际说出来的那句（没有 fallback、台词关了、被限速是 undefined）。 */
  | { status: "fallback"; reason: PluginTalkSkip; text?: string }
  | { status: "cancelled" };

export interface PluginTalkHandle {
  readonly id: string;
  readonly done: Promise<PluginTalkResult>;
  /**
   * 不要了：没开始就不叫，说到一半就停。已经说完的：桌面上还没冒出来的气泡撤回；`windowOnly` 的那句还排着念或正在念，
   * 语音停掉（只停这一句，字由插件留在小窗里）。
   */
  cancel(): void;
}

/** 话多 / 适中 / 安静（接口 1.25）。 */
export type PluginTalkLevel = "chatty" | "normal" | "quiet";
export const PLUGIN_TALK_LEVELS: readonly PluginTalkLevel[] = ["chatty", "normal", "quiet"];

export interface PluginTalkLeft {
  /** 照现在的进度，这局她大概还会自己开口几次（软上限 − 已用）。 */
  round: number;
  /** 今天还能说几句、一共几句（所有小游戏，她说的 + 你问的）。剩不到两成时 low 是 true。 */
  day: number;
  dayMax: number;
  low: boolean;
  /** 现在叫得了吗（没被关、聊天接口能用、不是全屏）。 */
  ready: boolean;
  level: PluginTalkLevel;
}

/** 当前局面（接口 1.25），给桌宠输入框的聊天用：line 最多 80 字，full 最多 3000 字。 */
export interface PluginGameContext {
  line: string;
  full: string;
  turn?: number;
}

/** 桌面上问到这局的一问一答（带了全文的那几句，接口 1.25）。 */
export interface PluginGameChat {
  id: string;
  question: string;
  answer: string;
  turn?: number;
  at: number;
}

/** 她这一下实际说了什么（接口 1.25，pet.react 回的）：shown 桌面气泡出了没有，spoken 念了没有。 */
export type PluginSaid =
  | { said: string; via: "line" | "say" | "model"; shown: boolean; spoken: boolean }
  /** off 你关了这个来源或这一种；rate 限速丢了；quiet 只做了表情动作（没有话）；noLine 没登记这一种也没给 say。 */
  | { said: null; why: "off" | "rate" | "quiet" | "noLine" };

/** 接口 1.25 的上限（主线定，插件改不了）。 */
export const TALK_LIMITS = {
  state: 4000,
  event: 600,
  question: 200,
  style: 200,
  maxChars: 200,
  defaultChars: 60,
  ctxLine: 80,
  ctxFull: 3000,
  /** 每局她自己开口最多几次（含开局、终局；最后 1 次留给 ending）。 */
  round: 16,
  /** 所有小游戏每分钟她自己开口最多几次。 */
  perMinute: 4,
  /** 每天默认、最多（0 等于全用台词）。 */
  day: 100,
  dayMax: 300,
  /** 你问的：同一个游戏几秒一次。 */
  askedGapMs: 5000,
  timeoutMs: 12_000,
  chatWords: 64,
  chatWord: 6,
  recordId: 64,
} as const;

/**
 * 一局怎么开始的（接口 1.20）：mode round 是「玩一局」（右键「玩一局 ▸」、「扩展 ▸ 小游戏」那一行、聊天里、休息提醒），
 * free 是平时开着（桌面上的那一行的「随便玩」）；by 是谁开的。已经开着的再开一局也叫 onStart。
 */
export interface PluginGameStart {
  mode: "free" | "round";
  by: "you" | "chat" | "break";
  /**
   * 聊天里按 game.tags 找到这个游戏时，对上的那个标签（接口 1.27）：「来一盘围棋」→ "围棋"。
   * 一个插件里有几种玩法（五子棋、围棋、象棋）时按它开哪一种；按名字找到的、不是聊天里开的没有，照插件自己的默认（比如上次玩的那种）。
   */
  tag?: string;
}

/** 一项成绩（接口 1.20）：name 最多 12 字（「最高分」「最快」），better 是越大越好还是越小越好，unit 最多 4 字。 */
export interface PluginGameRecord {
  name: string;
  value: number;
  better: "higher" | "lower";
  unit?: string;
}

/** 现在的状态（接口 1.21）：away 是你像不像不在电脑前（空闲 5 分钟算不在；不知道是 null）。 */
export interface PluginStatus {
  fullscreen: boolean;
  /** 托盘「打游戏（省显卡）」开着。 */
  gameMode: boolean;
  /** 免打扰中（自己开的、全屏、固定时段、开会……）。 */
  dnd: boolean;
  /** 专注中。 */
  focus: boolean;
  away: boolean | null;
}

/** 主线发给小游戏页面的控制消息（接口 1.21）：{ "cirra:control": "pause" | "resume" }。window.js 认出它，交给 cirra.onPause / onResume。 */
export const GAME_CONTROL = "cirra:control";

/**
 * 小游戏能叫她做的时刻（会自己结束的那几个；「在听」「摸头」要外面结束，不给）。
 * 后五个是一局下完的（接口 1.32，docs/plugins.md §9.37）：cheer 得意（她赢了）、pout 不服（她输了，别过脸）、relieved 松口气（险胜）、
 * stunned 愣住（被翻盘）、applaud 服气（真心服气、出师）。人物没写的借相近的状态，借不到就不做。旧主线不认，插件按 cirra.api 退回 greet、dizzy、annoyed。
 */
export const PLUGIN_MOMENTS = ["greet", "bored", "yawn", "annoyed", "headTap", "dizzy", "cheer", "pout", "relieved", "stunned", "applaud"] as const;
export type PluginMoment = (typeof PLUGIN_MOMENTS)[number];

/**
 * 她的一下反应（接口 1.20 的 cirra.pet.react）：马上做，不走通知中心。say 最多 30 字（气泡里，念不念照桌面的规矩，全屏、免打扰时不念）；
 * 两秒最多一次、一分钟最多 10 次，多的丢掉。
 * line（接口 1.24）：用插件自己登记的台词（notifications.addSource 的 lines，「通知 ▸ 台词」里能改），比 say 优先；
 * 那个来源的提醒方式是「关」「只记录」、或者这一种被关了：不说话（表情、动作照做），不退回 say；没登记这一种才用 say。
 */
export interface PluginReaction {
  emotion?: PluginEmotion;
  moment?: PluginMoment;
  say?: string;
  line?: PluginReactionLine;
}

/** 用哪一种台词（接口 1.24）：kind 是插件登记的来源里 lines 的 id（几个来源都有同名的用 plugin.json 里先写的那个）；values 填进 {…}，每个最多 30 字。 */
export interface PluginReactionLine {
  kind: string;
  values?: Record<string, string | number>;
}

/**
 * 小窗放在哪（接口 1.23，PluginWindowSpec 继承它）。overlay：桌面层，盖住整块主屏、透明，平时贴在桌面上
 * （图标上面、所有窗口下面，Win + D 也还在），页面用 cirra.hit 报哪几块点得到（别处点得穿），玩一局时 games.raise(true) 置顶。
 * 写了 overlay 的小窗 width、height、resizable、transparent 都不管；一个插件最多一个。
 */
export interface PluginWindowLayer {
  layer?: "window" | "overlay";
}

/** 读电脑上的东西（接口 1.23，PluginPermissions 继承它）：desktop 是桌面图标、窗口、任务栏的位置和大小（不给名字、标题），她在哪；1.30 起桌宠自己的设置窗口、对话记录也在窗口里（带 app），1.35 起还有游戏中心，置顶的窗口带 topmost；只发给桌面层的页面。 */
export interface PluginReadsPermission {
  /** weather（接口 1.31）是 cirra.weather：你那里现在的天气，不给城市名。reminders（接口 1.52）是 cirra.reminders：你设的提醒。 */
  reads?: ("desktop" | "weather" | "reminders")[];
}

/**
 * 桌宠自己的窗口里，桌面读数给的那几种：settings 设置窗口、chat 对话记录（接口 1.30），games 游戏中心（1.35）。别的自己的窗口（菜单、调试、小窗）不给。
 * 壳那边在 src-tauri/src/desktop_layout.rs 的 APP_WINDOWS，两边对着（scripts/desktop-layout-contract.test.ts 查）。
 */
export const APP_WINDOW_KINDS = ["settings", "chat", "games"] as const;
export type PluginAppWindowKind = (typeof APP_WINDOW_KINDS)[number];

/** 页面收到的桌面读数（接口 1.23，window.js 的 cirra.desktop.onLayout）：逻辑像素，桌面层左上角是原点；窗口最前面的在第一个。 */
export interface PluginDesktopLayout {
  width: number;
  height: number;
  icons: { x: number; y: number; w: number; h: number }[];
  /**
   * app（接口 1.30）：这是桌宠自己的哪个窗口；别人的窗口没有这一项。
   * topmost（接口 1.35）：总在最前面的窗口（玩一局时桌面层置顶了也可能盖在它上面）；不置顶的没有这一项，老 Cirra 也没有，都当不置顶。
   */
  windows: { x: number; y: number; w: number; h: number; maximized: boolean; app?: PluginAppWindowKind; topmost?: boolean }[];
  taskbar: { x: number; y: number; w: number; h: number } | null;
  /** 她的身体（她藏起来了是 null）。 */
  pet: { x: number; y: number; w: number; h: number } | null;
  /** 桌面在最前面（Win + D、点了桌面）。 */
  desktopFront: boolean;
}

/** plugin.json 里小游戏的那一段（PluginManifest 继承它）。 */
export interface PluginGameManifest {
  /** 这个插件是小游戏（接口 1.20）：放进「扩展 ▸ 小游戏」，那里开一局、看成绩。 */
  game?: PluginGameSpec;
  /** 要的本机素材（接口 1.26，小游戏才有）：「扩展 ▸ 小游戏」里每一项一个「导入…」，最多 4 项。 */
  assets?: PluginAssetSpec[];
}

/**
 * 一套本机素材（接口 1.26，docs/minigames-interface.md §1.23）：你自己的精灵图这类，只在你的电脑上（别人做的、不能分发的也行）。
 * 你选一个 zip，主线解开、只留图片（png、webp、jpg、gif）和 json，放进插件数据文件夹的 assets\<id>\；页面从 cirra.assets.url 给的地址读。
 * 主线不认任何一套素材：哪个文件是什么动作是插件自己的事。
 */
export interface PluginAssetSpec {
  /** 小写字母、数字、短横线，最多 20 字。 */
  id: string;
  /** 「主角的精灵图」，最多 30 字。 */
  label: string;
  /** 要什么样的（「按动作分文件夹的 PNG」），最多 200 字。 */
  help?: string;
  /** 解开以后一共最多多大（MB，1–50，默认 20）。 */
  maxMB?: number;
}

/** cirra 里小游戏的那几样（CirraHost 继承它）。 */
export interface PluginGamesHost {
  /** 小游戏（接口 1.20）：plugin.json 写了 game 的插件才有用，别的插件调了出错。 */
  readonly games: {
    /** 开始一局（「扩展 ▸ 小游戏」里点了、聊天里叫了、休息时点了「玩一局」）：小窗已经开好了。回取消的。 */
    onStart(fn: (how: PluginGameStart) => void): () => void;
    /** 不玩了（关了小窗、点了「关掉」、插件关了之前）。回取消的。 */
    onStop(fn: () => void): () => void;
    /** 报一项成绩：比存着的好才记，回是不是破纪录（破了她会知道）。 */
    record(record: PluginGameRecord): boolean;
    /** 一局完了，一句小结（最多 80 字）：她下一句聊天时知道，也记进对话记录一行。recordId（接口 1.25，最多 64 字）：那一行带「看这局」。 */
    round(result: { summary: string; recordId?: string }): void;
    /** 桌面层（接口 1.23）：玩一局时置顶（true）、完了放回桌面上（false）。不是桌面层的没用。 */
    raise(on: boolean): void;
    /** 叫她用模型说一句（接口 1.25，要 permissions.talk）：一局开着才行（onStart 到 onStop）。 */
    talk(request: PluginTalkRequest): PluginTalkHandle;
    talkLeft(): PluginTalkLeft;
    talkLevel(): PluginTalkLevel;
    /** 只改这个游戏的；和「扩展 ▸ 小游戏」里那一项是同一个。 */
    setTalkLevel(level: PluginTalkLevel): void;
    /** 当前局面（要 permissions.talk）：null 是这局没在下（完了、复盘、看以前的局）。主线只留最新一份。 */
    setContext(ctx: PluginGameContext | null): void;
    /** 桌面上问到这局、带了全文的那一问一答（要 game.talk.chat）。回取消的。 */
    onChat(handler: (e: PluginGameChat) => void): () => void;
    /** 对话记录里点了「看这局」（round 的 recordId）：小窗已经开好。回取消的。 */
    onOpenRecord(handler: (recordId: string) => void): () => void;
    /**
     * 打开游戏中心、停在这个游戏的详情页（接口 1.39）。开了回 true；一分钟里第二次（SHOW_CENTER_EVERY_MS）、
     * 专注、全屏、打游戏模式、免打扰时不开，回 false。不用权限。
     */
    showCenter(): boolean;
  };
  /** 她的反应（接口 1.20，只给小游戏）。1.25 起回她实际说了什么。 */
  readonly pet: { react(reaction: PluginReaction): PluginSaid };
  /** 现在的状态（接口 1.21）。onChange 变了才叫（最多 2 秒晚一点），回取消的。 */
  readonly status: { get(): PluginStatus; onChange(fn: (now: PluginStatus) => void): () => void };
  /**
   * 本机素材（接口 1.26，plugin.json 的 assets 里写了的 id）。files：导入了的文件（用 / 隔开的相对路径，没导入是空的）；
   * url：页面里用的地址（只给这个插件自己的页面）；onChange：你导入了、清掉了（回取消的）。
   */
  readonly assets: { files(id: string): string[]; url(id: string, file: string): string; onChange(fn: (id: string) => void): () => void };
}
