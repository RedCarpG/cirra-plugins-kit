// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/settings-schema.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 设置描述：所有模块共用的格式（docs/extensions.md §3）。v0.13 的通知模组是第一个用它的 Cirra 模块；
// v0.14 的托盘、设置窗口都只认这个格式。前端用 `import type` 引用。
//
// 托盘只画得了开关、单选、按钮（各模块先整理好再给它）；设置窗口画全部类型（docs/settings-window.md §3）。

export interface SettingOption {
  id: string;
  label: string;
  /** 选择器（picker）里每格名字下面的小字（v0.25 第②步）。 */
  detail?: string;
  /** 选择器里每格的图：站内路径或者扩展包的 cirrapack 地址。没有就画名字的头一个字。 */
  image?: string;
  /**
   * 几个选项合成选择器里的一格（docs/thumbnails.md）：`group` 一样的放在一起，格子上写 `groupLabel`，点开是一排按钮，
   * 每个写 `variant`（「半身」「全身」）。菜单里一格也只占一行（点了换到这个人物最近用的那种）。
   */
  group?: string;
  groupLabel?: string;
  variant?: string;
  /** 「▶ 试听」用哪个声音（v0.25 第③步：声音的总选择，选项 id 是「引擎|声音」，试听只要声音）。没写就用 id。 */
  preview?: string;
  /** 普通下拉框里归到哪一类（连着的同一类放在一个小标题下面）。 */
  category?: string;
}

/**
 * 改了一项设置以后会怎样，她说哪一类话（docs/settings-announce.md §1）：
 * - `visible`：改了马上看得见（大小、位置、样子、打开一个窗口），不说
 * - `self`：这个模块自己会说一句（开始专注说「25 分钟后叫你」、开一局游戏），设置这边不再说
 * - `state`：开关、选项，说新状态（「剪贴板助手开了」「专注多久换成「40 分钟」了」）
 * - `act`：做了一件事，按按钮上的动词说（开始了、停了、加上了、查过了……，打开窗口、文件夹的不说）
 * - `remove`：删掉、清空、取消一样东西，说是哪一个（「「开会」取消了」「对话记录清空了」）
 * - `{ say }`：用这一项自己的台词种类（开关是 `<say>-on`、`<say>-off`，别的就是 `<say>`），比如免打扰
 * 没写的：开关、单选算 state；滑杆、填字、数字、颜色、状态、图算 visible；按钮、表格里的按钮算 act。
 * 插件也能写（接口 1.49，docs/plugins.md §9.54）：不认识的值当没写；`{ say }` 只认「设置变了」台词库里登记过的种类
 * （sidecar/src/plugins/effect-check.ts），没登记的退回按类型推。不认识这个字段的老 Cirra 照旧从 type 推。以后对外。
 */
export type SettingEffect = "visible" | "self" | "state" | "act" | "remove" | { say: string };

interface ItemBase {
  id: string;
  label: string;
  /** 灰色说明。 */
  help?: string;
  /** 名字下面一个能点开的小按钮（「权限 ⌄」），点开在这一项下面列出这几行。设置窗口才画，托盘、简易设置不管。 */
  details?: { label: string; lines: string[] };
  /** 这一项上面的小标题（一张卡片里分几块时）。 */
  heading?: string;
  /** 归到这一段的哪一步（段写了 `steps` 时，接口 1.22，docs/settings-subpages.md B3；数字框、滑杆的 `step` 是每格多少，别混）。 */
  inStep?: string;
  /** 归到哪一组：连着的同一组收进一张能展开的卡片（台词按来源分）。 */
  group?: string;
  /** 现在用不上：看得到，变暗、选不了。 */
  disabled?: boolean;
  /** 放进快捷设置（v0.14）。 */
  quick?: boolean;
  /** 改了以后会怎样、她说哪一类话（docs/settings-announce.md §1）。段、模块上也能写，近的那层优先；都没写就从 type 推。 */
  effect?: SettingEffect;
  /** 老写法（2026-11-12）：false 等于 `effect: "visible"`。Cirra 自己的项都换成了 effect；插件可能还在用，照旧认。 */
  announce?: boolean;
  /** 放进简易设置窗口（v0.25 第②步，docs/settings-v2.md §3.4）：新人最常改的一两项。没写的只在详细设置里。 */
  basic?: boolean;
  /** 简易设置里名字下面那一句（大白话，docs/simple-links.md）；详细设置里用 help。 */
  basicHelp?: string;
  /**
   * 要你处理（docs/attention.md）：这一项现在不对、要你去弄一下（hook 没装、没登录、API key 没填、没连上）。
   * 设置窗口里标黄点；模块关着、不是你要用的就别标。
   */
  attention?: boolean;
  /** 名字前面的符号（v0.14：🔕 免打扰、🔊 朗读），把有关联的设置连在一起；没有就用模块的。 */
  icon?: string;
  /** 设置窗口里在名字旁边放「详细 ›」，跳到这一栏（模块，或者「模块/子栏」），比如通知里 Claude Code 跳到它的联动页。托盘不管。 */
  link?: string;
  /** 那个链接上写什么（默认「详细 ›」）；比如没填 key 时写「去填密钥 ›」跳到【插件 ▸ 连接的账号】（2026-11-12）。 */
  linkLabel?: string;
  /** 别的项是这些值时才显示，比如 { "dnd.quiet": true }。 */
  visibleIf?: Record<string, boolean | string | string[]>;
  /**
   * 聊天里让她改这一项时（docs/chat-settings.md §2.3）：direct 直接改、ask 先在气泡里问、no 聊天里不能改。
   * 没写的：主线模块里能填值的类型（开关、单选、数字、滑杆、文字、颜色）直接改，插件那一栏的先问，别的类型不能改。
   */
  chat?: "direct" | "ask" | "no";
}

/** 按钮要填的东西（设置窗口里弹一个小表单）。 */
/** 点了先选一个文件（docs/plugins.md §9.18「从文件装…」）：设置窗口弹出选文件的框，选好的路径放进 inputs 的 path。 */
export interface PickFile {
  title: string;
  /** 文件类型的名字（「Cirra 插件」）和扩展名（不带点）。 */
  name: string;
  extensions: string[];
  /** 选文件夹（笔记文件夹，docs/notes.md）：extensions 不管。 */
  directory?: boolean;
}

export interface ActionInput {
  id: string;
  /** password：填了以后不显示出来（v0.18：API key）。 */
  type: "text" | "number" | "select" | "password";
  label: string;
  help?: string;
  optional?: boolean;
  /** type 是 select 时的选项（比如「添加模型」选哪个引擎）。选项的 detail：选中时写在下拉框下面（网址能点）。 */
  options?: SettingOption[];
  /**
   * 下拉框说明挪到这一项下面（接口 1.13）：写同一个表单里一个下拉框的 id，那个下拉框选中项的 detail 改写在这一项下面
   * （比如「哪家」的授权码怎么拿，写在密码框下面）。不写就在下拉框下面。
   */
  hintFrom?: string;
}

/** 一个操作：表格每行的（rowActions）、表上的（actions）、单独的按钮。 */
export interface ActionDef {
  id: string;
  label: string;
  inputs?: ActionInput[];
  /** 做之前先问一句。 */
  confirm?: string;
  /** 先选一个文件（路径放进 inputs 的 path）。 */
  pickFile?: PickFile;
  /** 这一页最常用的按钮：强调色实心。 */
  primary?: boolean;
  /** 点了顺便打开同一模块的这一段（合着的卡片）。 */
  opens?: string;
  /** 只是听听、看看，不改设置（念法的「试听」「试一句…」）：做完她不说话。老写法，等于 `effect: "visible"`；插件还在用，照旧认。 */
  quiet?: boolean;
  /** 点了以后会怎样（SettingEffect）；不写的跟这张表所在的项、段、模块，再不写就是 act，按 label 的动词说。 */
  effect?: SettingEffect;
}

/** 表格的一行。`actions` 是这一行能做的操作（ActionDef 的 id），`params` 做的时候一起交回模块。 */
export interface ListRow {
  id: string;
  label: string;
  /** 灰色的第二行，比如状态、大小。 */
  detail?: string;
  /** 0–100：名字右边画一条占比条（模型用量「按功能」，docs/usage-page-2.md）；老的设置窗口不认就只有字。 */
  percent?: number;
  actions?: string[];
  params?: Record<string, unknown>;
}

/** 台词表的一行（docs/lines.md §7）：一句话、什么情境说、换什么表情。 */
export interface LineRow {
  text: string;
  /** 情境（lines.ts 的 WHENS）；不写是「总是」。 */
  when?: string;
  /** 表情；不写是跟着这种通知。 */
  emotion?: string;
  /** 让 Claude 新写的、还没留下的（标「新」，留下了才存）。 */
  fresh?: boolean;
}

export type SettingItem =
  /**
   * `lead`（接口 1.57，docs/plugins.md §9.64）：这一页的主开关（工具插件的「启动 / 停止」这种）：放在第一段第一项，
   * 设置窗口里画成一块醒目的卡片，开着时带强调色。一页最多一个。老 Cirra 不认，照普通开关画。以后对外。
   */
  | (ItemBase & { type: "toggle"; lead?: boolean })
  /**
   * 单选。`picker`：选项多、要看图或者试听的（形象、声音），设置窗口里画成「现在是哪个 + 换…」，点开是一格一格的
   * （v0.25 第②步）；托盘照常是单选。`preview`：每个选项能「▶ 试听」（选项的 id 是声音）。
   */
  | (ItemBase & { type: "select"; options: SettingOption[]; picker?: boolean; preview?: boolean })
  /**
   * 一行字。`pickFile`（插件接口 1.59，以后对外）：填的是文件夹或文件的路径，输入框右边多一个「选择…」，选好的路径当成这一项的值
   * 交回（和手填一样走 set）。不认它的老设置窗口只画输入框。docs/settings-layout.md 规则 13。
   */
  | (ItemBase & { type: "text"; pickFile?: PickFile })
  /** 选颜色（值是 #rrggbb）。 */
  | (ItemBase & { type: "color" })
  | (ItemBase & { type: "number"; min?: number; max?: number; step?: number; unit?: string })
  /** 滑杆：能拖到任意值，拖到 `marks`（杆上的分段）附近会吸上去。 */
  | (ItemBase & { type: "slider"; min: number; max: number; step?: number; unit?: string; marks: { value: number; label: string }[] })
  /** 一张表；值是每行（老的写法是每行一段文字）。行尾的操作在 rowActions 里定义，表下面的在 actions 里。 */
  /** `compactAction`：简易设置里这张表右边放的按钮（不写就是 actions 的第一个）。 */
  /** `trayClick`：托盘里每一行能点，点了发这个按钮（带这一行的 id）；不写就只能看。 */
  /** `searchRows`：表里每一行也进设置窗口的搜索（装了的东西、填的账号这种）；会自己变的（通知记录、最近的邮件）别标。 */
  /** `empty`：表空的时候写什么（一句：为什么空、怎么加，比如「还没加文件夹：点「添加文件夹…」」；正在读、正在量时写「正在量……」）。不写是「还没有」。 */
  | (ItemBase & { type: "list"; source: string; rowActions?: ActionDef[]; actions?: ActionDef[]; compactAction?: ActionDef; trayClick?: string; empty?: string; searchRows?: boolean })
  /** 一个按钮（比如声音模块的「让出显卡」）；`action` 是交回模块的动作名。 */
  /** `url`：打开网页的按钮（比如声音工作室），点了用浏览器打开这个 http(s) 地址，不交回模块。 */
  /** `button`：设置窗口里右边按钮上写什么（「重启」「恢复」），左边照写 label；不写就从 label 开头的动词拆（docs/settings-scan.md §2）。 */
  /**
   * `window`（插件接口 1.48，docs/window-open-state.md）：这个按钮开的是插件自己 plugin.json 里的哪个小窗。写了的，那个小窗开着时
   * 菜单、轮盘里这一项画成开着（勾、实心），再点一下关掉小窗（交回的动作是 CLOSE_WINDOW_ACTION，主线自己关，不交给插件）。
   * 不写照旧是普通按钮。以后对外。
   */
  | (ItemBase & { type: "action"; action: string; inputs?: ActionInput[]; confirm?: string; url?: string; primary?: boolean; pickFile?: PickFile; button?: string; window?: string })
  /**
   * 只读的一行状态（比如显卡占用、连上没有）。值是要显示的文字。`busy`：正在做（量占用空间），文字前面转个圈。
   * `percent`（0–100）：文字前面画一条进度条，70% 起变黄、90% 起变红（订阅额度，docs/usage-page-2.md），和 `busy` 一起写的是做到哪了、不变色；老的设置窗口不认就只有字。
   */
  | (ItemBase & { type: "status"; busy?: boolean; percent?: number })
  /** 一张图（比如插件 wechat 扫码绑定的二维码）。值是 data:image/… 的网址，别的不画。托盘不管。 */
  | (ItemBase & { type: "image"; alt: string })
  /**
   * 一种通知的台词表（docs/lines.md §7）；值是每句（LineRow[]）。改了以后整组交回模块（动作 save，参数 rows）。
   * `vars` 能填的 {…}；`samples` 试听时填的示例值；`maxLength` 每句最多几个字；`anchor` 跳到这一段用的名字（来源 id）。
   * 「加一句」「删除」「▶ 试听」设置窗口自己画；`actions` 是表上另外的按钮（让 Claude 写、恢复默认）。新句子行上的「留下」「不要」
   * 交回动作 keep / discard，参数 text。
   */
  | (ItemBase & {
      type: "lines";
      vars: string[];
      samples: Record<string, string>;
      whens: SettingOption[];
      emotions: SettingOption[];
      maxLength: number;
      anchor?: string;
      actions?: ActionDef[];
    });

export interface SettingSection {
  id: string;
  title: string;
  /** 这一段的项改了以后会怎样（SettingEffect）；项上写了的听项的。 */
  effect?: SettingEffect;
  /** 设置窗口里单拉出来做这个模块下面的一个子栏（比如「通知 ▸ 记录」）；托盘照常放在模块的子菜单里。 */
  page?: boolean;
  /**
   * 详细设置里画成合上的展开卡片（v0.25 第②步）；合着时右边写 `summary`（「6 个」「基础」），没写就由窗口自己数。
   * 托盘不管。
   */
  fold?: boolean;
  summary?: string;
  /**
   * 画成一步一步的引导（接口 1.22，docs/settings-subpages.md B3）：项照 `inStep` 归到每一步下面，做好的打勾；
   * 第一个没做好的是「现在这一步」，后面的变暗（还能看、能填）。没写 `inStep` 的项放在最前面。老 Cirra 不认，照普通的段画。
   */
  steps?: { id: string; title: string; done: boolean }[];
  items: SettingItem[];
}

export interface SettingsSchema {
  module: string;
  title: string;
  /** 模块的符号（🔔 通知、🔊 声音），托盘里模块名、快捷和最近里属于它的项前面都带上。 */
  icon?: string;
  /** 整个模块改了都会怎样（SettingEffect，3D 光照、滤镜整个都是 visible）；段、项上写了的听它们的。 */
  effect?: SettingEffect;
  schemaVersion: number;
  sections: SettingSection[];
  /**
   * 别的模块要在设置窗口里多一栏（docs/plugins.md §3.3）：开着的插件各自那一栏放在哪个大类、左边叫什么。
   * 只有「插件」（plugins）发。
   */
  extraViews?: { module: string; category: string; label: string }[];
  /**
   * 现在怎样、下一步做什么（接口 1.22，docs/settings-subpages.md B3）：插件详细页最上面那一句、列表里那一行的第二句。
   * todo（还差一步）、error（坏了）时画成黄条、红条，按钮跳到 `go` 那一项（不写跳到第一个标了 attention 的）；done 不画。
   * 不写的照旧从标了 attention 的项里取。`text` 写成一句话（「还没填机器人密钥」），不写「点右边」「点下面」：这句话不在那一项旁边。
   */
  setup?: { state: "done" | "todo" | "error"; text: string; detail?: string; go?: string; button?: string };
  /** 这一栏连着的独立程序：名字、版本、有没有新版（接口 1.61，SettingProgram）。插件详细页最上面那一块的第一行。以后对外。 */
  program?: SettingProgram;
}

/**
 * 插件连着的独立程序（接口 1.61，docs/settings-layout.md §7）：账本连着 Ledgerloom、Discord 连着 Bot 程序。
 * 插件只报数据，句子由 Cirra 拼（program-line.ts 的 programLine），每个插件说法一样。老版本 Cirra 不认识就不画。
 * 报了它，设置里就别再放名字带「版本」的行（规范 program-once）：同一个版本只在一处。
 */
export interface SettingProgram {
  /** 点按钮时带回来的项 id（像 "ledgerloom.program"）：走 panel.action(id, "check" | "update")，只有主人亲手点才发。 */
  id: string;
  /** 程序名，照它自己的写法（LedgerLoom、MarketLens）。 */
  name: string;
  /** 现在的版本；查不到就不写。 */
  version?: string;
  /**
   * latest 已经是最新；update 有新版（写 latest）；restart 新的已经装好、重启那个程序后生效；
   * unknown 不知道有没有新的；checking / updating 正在查、正在更新。
   */
  state: "latest" | "update" | "restart" | "unknown" | "checking" | "updating";
  /** 新版本号（state 是 update 时）。 */
  latest?: string;
  /** 一句补充，最多 30 字（「还不能更新：账本开着」「没连上」）。 */
  note?: string;
  /** 长说明（为什么更新不了、上次失败在哪），最多 400 字：收在这一行的「更多」里。 */
  detail?: string;
  /** 这一行要你留意（上次没更新成、演练没通过）：画成提醒色。有新版本来就带提醒色，不用再写。 */
  warn?: boolean;
  /**
   * 插件做得到的才报：check 画成「检查更新」，update 画成「更新」（只在 state 是 update 时出）。
   * 有新版但暂时更新不了：只报 check，画的就是「检查更新」。
   */
  actions?: ("check" | "update")[];
  /**
   * 正在更新时做到哪（接口 1.62，docs/settings-layout.md §10）：state 是 updating 时，这一行下面画进度条。
   * `step`：现在在做什么，最多 20 字（「装依赖」）；`since`：什么时候开始的（Date.now()），Cirra 写「已经 1 分 20 秒」、自己往上走；
   * `percent`（0–100）：知道到百分之几才写，不知道就不写，画成来回走的条，别编一个数。
   */
  progress?: { step?: string; since?: number; percent?: number };
  /**
   * 改了什么（接口 1.64，docs/settings-layout.md §11）：一条一句，新的在前。state 是 update 时是新版的内容，画成「改了什么」；
   * latest、restart 时是刚换上的这一版的，画成「刚更新了什么」。最多画 40 条、每条 160 字，多的写「还有几条」。没有就不写。
   */
  changes?: string[];
}

/** 项的 id → 现在的值。toggle 是 boolean，select / text / status 是 string，number 是数字，list 是每行，lines 是每句。 */
export type SettingValues = Record<string, boolean | string | number | string[] | ListRow[] | LineRow[]>;

/**
 * 改值、点按钮的结果（§3.2）。托盘只用到 ok 和 invalid；
 * needsConsent（装什么、多大、许可，同意后带 confirm 再做一次）和 task（进度另外推）给设置窗口。
 */
export type SetResult =
  /**
   * `note`（接口 1.42，docs/plugins.md §9.47）：做完了一句说明（「查了 3 个，没有新视频」），写在她那句「好了」的气泡下面。
   * 只做事、不改设置的按钮用得上；一行，不超过 ACTION_NOTE_MAX 个字，长的截短。以后对外。
   */
  | { result: "ok"; note?: string }
  | { result: "invalid"; reason: string }
  /** `retry`：同意以后做什么（带 confirm: true）。 */
  | { result: "needsConsent"; consent: { text: string; [key: string]: unknown }; retry?: { action: string; params: Record<string, unknown> } }
  | { result: "task"; task: string };

/** 按钮做完那句说明（SetResult 的 note）最多几个字，多的截短、末尾是「…」。 */
export const ACTION_NOTE_MAX = 60;

/** 插件交回的说明收拾成一行：不是字符串、空的不要；空白、换行并成一个空格；太长截短。 */
export function cleanNote(note: unknown): string | undefined {
  if (typeof note !== "string") return undefined;
  const one = note.replace(/\s+/g, " ").trim();
  if (!one) return undefined;
  const chars = [...one];
  return chars.length > ACTION_NOTE_MAX ? `${chars.slice(0, ACTION_NOTE_MAX - 1).join("")}…` : one;
}

/** 结果里的说明收拾好：ok 以外的、没写说明的原样交回；ok 里写坏的说明去掉。 */
export function cleanResult(outcome: SetResult): SetResult {
  if (outcome?.result !== "ok" || !("note" in outcome)) return outcome;
  const note = cleanNote(outcome.note);
  return note ? { result: "ok", note } : { result: "ok" };
}

/** visibleIf 满足没有。 */
export function isVisible(item: SettingItem, values: SettingValues): boolean {
  if (!item.visibleIf) return true;
  // 写成数组：是其中一个就显示（v0.19：「允许使用工具」在 OpenAI 兼容接口和插件加的接口下都有）
  return Object.entries(item.visibleIf).every(([id, want]) => (Array.isArray(want) ? want.includes(values[id] as string) : values[id] === want));
}

/** 托盘里画得出来、能钉进快捷的：开关、单选、不用填东西的按钮（设置窗口的星标、sidecar 给托盘的插件项都照这个）。 */
export const isPinnable = (item: SettingItem) => item.type === "toggle" || item.type === "select" || (item.type === "action" && !item.inputs?.length);

/**
 * 写了 `window` 的按钮、那个小窗开着时，菜单里这一项交回的动作（docs/window-open-state.md）：sidecar 收到就关掉那个小窗，不交给插件。
 * 发进菜单的值里 `values[项 id]` 是这个小窗开没开（true / false）。不带冒号：带冒号的动作是表格里的一行（trayClick）。
 */
export const CLOSE_WINDOW_ACTION = "~close-window";

/** 表格的一行显示成什么（老写法是一段文字）。 */
export const rowLabel = (row: string | ListRow) => (typeof row === "string" ? row : row.label);
