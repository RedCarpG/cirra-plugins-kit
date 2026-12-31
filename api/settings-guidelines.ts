// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/settings-guidelines.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 设置页规范的自动检查（docs/settings-guidelines.md）：输入一份设置描述，输出不合规矩的地方。纯 TS，不碰 Node，
// 插件仓库以后通过 kit 复用同一份。主线的卡口在 scripts/settings-guidelines.e2e.test.ts。

import { DEFAULT_BUTTON, isDangerLabel, splitActionLabel } from "./action-label.js";
import type { ActionDef, SettingItem, SettingSection, SettingsSchema, SettingValues } from "./settings-schema.js";

export type GuidelineRule =
  | "one-primary"
  | "open-first"
  | "long-run"
  | "button-verb"
  | "open-sections"
  | "status-place"
  // 排版规则（docs/settings-layout.md，2026-12-17）
  | "danger-last"
  | "label-emoji"
  | "help-length"
  // 名字写成规范名词（docs/ui-wording.md §3.1，2026-12-18）
  | "plain-name"
  // 主开关（lead，接口 1.57）：一页最多一个，放第一段第一项（2026-12-22）
  | "lead-first"
  // 设置详情页全过一遍后补的（docs/settings-layout.md §6，2026-12-23）
  | "same-label"
  | "split-row"
  | "echo-title"
  | "thin-sections"
  | "option-help"
  | "status-length"
  // 路径一行、启动用主开关（docs/settings-layout.md 规则 13、15，2026-12-23）
  | "path-pick"
  | "run-lead"
  // 启动块：主开关那一段只放启动这一件事（规矩 17，2026-12-24）
  | "lead-block"
  // 报了程序行（program，接口 1.61）就不再放名字带「版本」的行：同一个版本只在一处（规矩 18）
  | "program-once"
  // 有启动开关（要另外把程序跑起来）就报程序行：连的是哪个程序、哪一版（规矩 18）
  | "program-line"
  // 摊开的一段别太长，把后面的块挤下去（规矩 19，2026-12-30）
  | "tall-section";

export interface GuidelineIssue {
  rule: GuidelineRule;
  /** 哪一页：模块 id，单拉出来做子栏的段是「模块/段 id」。 */
  page: string;
  /** 哪一项（或哪个按钮）；整页的问题不写。 */
  item?: string;
  /** 一句话：哪里不对、怎么改。 */
  message: string;
}

/** 一段连续的项里没有小标题，最多几项（再多就该分组了）。 */
export const MAX_RUN = 6;

/** 插件页摊开着的表超过几行就只露前几行、下面放「显示全部」（设置窗口 long-list.ts 照它画，`tall-section` 照它算）。 */
export const LIST_MAX = 6;
export const LIST_SHOWN = 5;
/** 摊开的一段最多几行：一项一行，表照露出来的行数算。再多就合起来（fold），合着时右边写一句现在的设置（summary）。 */
export const MAX_SECTION = 12;

/** 只能是这台电脑上的网页：插件连着的那个程序自己的页面，在主窗口里打开。 */
const LOCAL_URL = /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/;

/** 名字像一句口语（docs/ui-wording.md §3.1）：「她的…」「让她…」「怎么…」开头，「吗」「呢」「了没」结尾。只查段名、小标题、项名，不查按钮和说明。 */
const PHRASE_NAME = /^(她的|你的|让她|怎么|什么时候)|(吗|呢|了没|没有)$/;
export const isPhraseName = (name: string): boolean => PHRASE_NAME.test(name.trim());

/** 一页上摊开（不合着）的段最多几个（规则 6：除了「它替你做什么」，接线、排障、高级都合起来）。 */
export const MAX_OPEN = 3;

/** 按钮文字的头一个字：动词（「打开…」「同步」「试一下」）。新动词在这里加，别在检查里放过名词。 */
export const BUTTON_VERBS: readonly string[] = [
  "打开", "关闭", "关", "开", "开始", "停止", "停", "暂停", "继续", "重启", "重新", "重试", "重置", "恢复", "同步", "试", "试听", "试一", "听",
  "添加", "加", "新建", "删除", "删", "清空", "清除", "清理", "移除", "取消", "导入", "导出", "安装", "卸载", "更新", "升级", "检查", "查", "查看", "看",
  "登录", "退出", "登出", "连接", "断开", "绑定", "解绑", "配对", "授权", "选", "选择", "换", "更换", "改", "修改", "编辑", "设置", "设为", "保存", "保留",
  "复制", "粘贴", "刷新", "扫描", "测试", "运行", "启动", "启用", "停用", "允许", "拒绝", "确认", "留下", "不要", "让", "叫", "写", "生成", "下载", "上传",
  "去", "跳到", "显示", "隐藏", "展开", "收起", "录", "说", "念", "播放", "拿", "拉", "挑", "排", "整理", "合并", "拆", "撤销", "应用", "发送", "发", "收",
  "量", "读", "存", "备份", "换成", "用", "激活", "签", "领", "找", "搜索", "筛选", "标", "标记", "忽略", "清", "释放", "让出",
  // 设置窗口拆按钮用的那份动词（src/settings-window/action-label.ts）里有的、上面没有的
  "再", "填", "调", "玩", "不用", "钉", "做", "清掉", "删掉", "退回", "退",
];

/** 说明露着的第一句最多几个字（规则 4：一行内；设置窗口说明一行约 36 个字，docs/readable-help.md 的 --help-measure）。 */
export const MAX_HELP_LEAD = 36;

/** 说明露着的那一句：第一个在括号、引号外面的句号为止（和设置窗口 help-text.ts 的切法一样，这里只要长度）。 */
export function helpLead(text: string): string {
  const close: Record<string, string> = { "（": "）", "(": ")", "「": "」", "『": "』", "“": "”", "《": "》" };
  const stack: string[] = [];
  let out = "";
  for (const ch of text) {
    out += ch;
    if (close[ch]) stack.push(close[ch]);
    else if (stack.length && ch === stack[stack.length - 1]) stack.pop();
    else if (!stack.length && "。！？".includes(ch)) return out;
  }
  return out;
}

/** 状态值最宽多少个字（规则 8）：这一行有说明时右边一列约 22 个字宽；没说明时值能用掉大半行。超了就折成两行。 */
/** 名字像路径的文字项（规则 13）。 */
const PATH_LABEL = /(文件夹|路径|位置)$/;
/** 名字像「把程序开起来」的开关（规则 15）。 */
const RUN_LABEL = /^(运行|启动)/;
/** 启动块（第一项是主开关的那一段）最多几项：主开关、随 Cirra 启动、打开页面，再留一项。多了就不是「启动」这一件事了。 */
export const LAUNCH_MAX = 4;
export const MAX_STATUS = 22;
export const MAX_STATUS_ALONE = 40;

/** 一串字大约几个汉字宽：汉字、全角标点算 1，字母、数字、半角标点算 0.55。 */
export function textWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += /[\x00-\xff]/.test(ch) ? 0.55 : 1;
  return Math.round(w * 10) / 10;
}

/** 一项在页面上叫什么：按钮项是拆掉动词以后左边那个名字（可能是空的），别的就是 label。 */
export const shownName = (item: SettingItem): string => (item.type === "action" ? splitActionLabel(item.label, item.button).name : item.label);

/** 删东西、断开的按钮：开头是删 / 清空 / 卸载 / 解除（设置窗口画成红字）。只是要确认的（装钩子、写配置）不算。 */
export const isDangerItem = (item: SettingItem): boolean => item.type === "action" && !item.primary && isDangerLabel(item.label);

const EMOJI = /\p{Extended_Pictographic}/u;

export interface GuidelineOptions {
  /** 一段连续的项没有小标题最多几项（默认 MAX_RUN）。 */
  maxRun?: number;
  /** 认的动词（默认 BUTTON_VERBS）。 */
  verbs?: readonly string[];
  /** 不查按钮动词的按钮：「模块/项 id」或按钮的 id。破例要在名单旁边写为什么。 */
  skipVerb?: ReadonlySet<string>;
  /** 页上有小窗时，那个「打开」按钮的项 id（插件在 plugin.json 里声明了窗口、但项里没写 `window` 时由调用方告诉）。 */
  windowItems?: readonly string[];
  /** 一页摊开的段最多几个（默认 MAX_OPEN）。 */
  maxOpen?: number;
  /** 不查「摊开的段太多」「状态放错段」的页（页 id）。破例要在名单旁边写为什么。 */
  skipGrouping?: ReadonlySet<string>;
  /** 只查这几条（主线的卡口：一个模块一页查规则 1–4，按设置窗口真的分页查规则 6）。不给就全查。 */
  rules?: readonly GuidelineRule[];
  /** 这一页现在的值：给了才查状态值的长度（`status-length`）。值是活的，查的是导出那一刻的样子（通常是「还没连上」）。 */
  values?: SettingValues;
  /** 不查这几条的项（「规则:项 id」，如 `same-label:discord.stop`）。破例要在名单旁边写为什么。 */
  skipItems?: ReadonlySet<string>;
}

/** 一页：几段，和哪几段是合着的（不给就看段自己的 `fold`；主线的页由设置窗口的分类表决定合不合，调用方算好了给）。 */
export interface GuidelinePage {
  id: string;
  sections: SettingSection[];
  folded?: (section: SettingSection) => boolean;
  /**
   * 哪几段是一块的开头，状态能放（不给就只有第一段）。主线一页由几块拼成（分类表的一个 part 一块：「待办和小结」是待办、
   * 小结两个模块），每块的第一段算它那块的页首。
   */
  heads?: (section: SettingSection) => boolean;
}

/** 一份描述里的页：模块自己一页，写了 `page` 的段单拉出来一页。 */
export function pagesOf(schema: SettingsSchema): GuidelinePage[] {
  const main: SettingSection[] = [];
  const pages: GuidelinePage[] = [];
  for (const section of schema.sections) {
    if (section.page) pages.push({ id: `${schema.module}/${section.id}`, sections: [section] });
    else main.push(section);
  }
  return main.length ? [{ id: schema.module, sections: main }, ...pages] : pages;
}

/** 按钮的名字：写了 `button` 的用它（右边按钮上的字），不然是 label。 */
export const buttonText = (item: SettingItem): string => (item.type === "action" ? (item.button ?? item.label) : "");

/** 启动块：第一项是主开关的那一段。 */
const startsWithLead = (s: SettingSection) => s.items[0]?.type === "toggle" && s.items[0].lead === true;

const startsWithVerb = (text: string, verbs: readonly string[]) => verbs.some((v) => text.startsWith(v));

function actionsOf(item: SettingItem): ActionDef[] {
  if (item.type === "list") return [...(item.actions ?? []), ...(item.rowActions ?? [])];
  if (item.type === "lines") return item.actions ?? [];
  return [];
}

export function checkSettingsSchema(schema: SettingsSchema, options: GuidelineOptions = {}): GuidelineIssue[] {
  const issues = pagesOf(schema).flatMap((page) => checkPage(page, options));
  if (schema.program && (!options.rules || options.rules.includes("program-once")))
    for (const item of schema.sections.flatMap((s) => s.items))
      if ((item.type === "status" || item.type === "action") && item.label.includes("版本") && !options.skipItems?.has(`program-once:${item.id}`))
        issues.push({ rule: "program-once", page: schema.module, item: item.id, message: `「${item.label}」：程序的版本已经写在最上面那一行（program），这里别再放一遍` });
  // 有「启动 xx」主开关的那一栏连着一个独立的程序：报 program，让人在最上面看到是哪个程序、哪一版
  const lead = schema.sections.flatMap((s) => s.items).find((i) => i.type === "toggle" && i.lead === true && RUN_LABEL.test(i.label.trim()));
  if (lead && !schema.program && (!options.rules || options.rules.includes("program-line")) && !options.skipItems?.has(`program-line:${lead.id}`))
    issues.push({ rule: "program-line", page: schema.module, item: lead.id, message: `「${lead.label}」启动的是一个独立的程序：在设置描述里报 program（程序名、版本，接口 1.61），画在最上面一行` });
  return issues;
}

/** 状态项里只是指路的（写了 `link`，「在「提醒 ▸ 提醒方式」里」）不算现状，放哪段都行。 */
const isStateLine = (item: SettingItem) => item.type === "status" && !item.link;

/** 查一页（主线的卡口按设置窗口真的分页查，插件的一份描述用 checkSettingsSchema）。 */
export function checkPage(page: GuidelinePage, options: GuidelineOptions = {}): GuidelineIssue[] {
  const maxRun = options.maxRun ?? MAX_RUN;
  const maxOpen = options.maxOpen ?? MAX_OPEN;
  const verbs = options.verbs ?? BUTTON_VERBS;
  const isFolded = page.folded ?? ((s: SettingSection) => s.fold === true);
  const issues: GuidelineIssue[] = [];
  {
    const items = page.sections.flatMap((s) => s.items);
    const buttons = items.filter((i): i is Extract<SettingItem, { type: "action" }> => i.type === "action");
    const verbIssue = (id: string, text: string) => {
      if (!text || options.skipVerb?.has(id) || options.skipVerb?.has(`${page.id}:${id}`)) return;
      if (!startsWithVerb(text, verbs)) issues.push({ rule: "button-verb", page: page.id, item: id, message: `按钮「${text}」不是动词开头：写成「打开…」「同步」「试一下」这样做什么的字` });
    };

    // 1. 每页最多一个主操作
    // （表格每行的按钮 rowActions 不算：每一行各有各的，写法见规范）
    const primaries = [...buttons.filter((b) => b.primary).map((b) => b.id), ...items.flatMap((i) => (i.type === "list" ? (i.actions ?? []) : actionsOf(i))).filter((a) => a.primary).map((a) => a.id)];
    if (primaries.length > 1) issues.push({ rule: "one-primary", page: page.id, message: `一页有 ${primaries.length} 个主操作（${primaries.join("、")}）：只留最要紧的一个标 primary` });

    // 2. 有自己的窗口、网页的页：第一个按钮是「打开…」主操作
    const windowButtons = buttons.filter((b) => b.window || (b.url && LOCAL_URL.test(b.url)) || options.windowItems?.includes(b.id));
    if (windowButtons.length) {
      const first = buttons[0];
      const target = windowButtons[0];
      if (first !== target) issues.push({ rule: "open-first", page: page.id, item: target.id, message: `有窗口的页要把「${buttonText(target)}」放在所有按钮最前面` });
      else if (!first.primary || !buttonText(first).startsWith("打开")) issues.push({ rule: "open-first", page: page.id, item: first.id, message: `打开窗口的按钮「${buttonText(first)}」要写成「打开…」并标 primary` });
      else {
        // 不只是按钮里的第一个：它就是那一段的第一行，前面不垫一行现状（2026-12-30）；在启动块里的跟在主开关后面
        const home = page.sections.find((s) => s.items.includes(target));
        if (home && !startsWithLead(home) && home.items[0] !== target)
          issues.push({ rule: "open-first", page: page.id, item: target.id, message: `「${target.label}」要放在第一行，现在前面是「${home.items[0].label}」` });
      }
    }

    // 3. 连续的项太多没有小标题（段标题算头一个，`heading`、换了一步 `inStep` 算新的一组；写了 `group` 的收进能展开的卡片，不算）
    for (const section of page.sections) {
      if (isFolded(section)) continue; // 合着的卡片点开才看，不算摊在页上的
      let run = 0;
      let start = "";
      let lastStep: string | undefined;
      let reported = false;
      for (const item of section.items) {
        if (item.heading || item.inStep !== lastStep) {
          run = 0;
          start = item.id;
          reported = false;
        }
        lastStep = item.inStep;
        // 归了组的（台词按来源分）收进能展开的卡片，不摊在页上
        if (item.group) continue;
        run += 1;
        if (run > maxRun && !reported) {
          reported = true;
          issues.push({ rule: "long-run", page: page.id, item: start || section.items[0]?.id, message: `「${section.title}」连着超过 ${maxRun} 项没有小标题：用 heading 分成几小组（不常用的收到最后）` });
        }
      }
    }

    // 主开关（lead）：一页最多一个，是第一段第一项（醒目的那块在最上面）
    const leads = items.filter((i) => i.type === "toggle" && i.lead);
    const firstItem = page.sections.find((s) => s.items.length)?.items[0];
    if (leads.length > 1) issues.push({ rule: "lead-first", page: page.id, message: `一页有 ${leads.length} 个主开关（${leads.map((i) => i.id).join("、")}）：只留一个标 lead` });
    for (const l of leads) if (l !== firstItem) issues.push({ rule: "lead-first", page: page.id, item: l.id, message: `主开关「${l.label}」要放在第一段第一项` });
    // 启动块（规矩 17）：主开关那一段单拿出来画在插件页最上面，所以里面只放启动这一件事（主开关、随 Cirra 启动、打开页面）
    const launch = page.sections.find((s) => s.items.length > 0 && s.items[0] === leads[0]);
    if (launch && launch.items.length > LAUNCH_MAX)
      issues.push({ rule: "lead-block", page: page.id, item: leads[0].id, message: `主开关「${leads[0].label}」那一段有 ${launch.items.length} 项：只留启动这一件事（最多 ${LAUNCH_MAX} 项），别的挪到下一段` });

    // 填路径的一行带「选择…」（规则 13）：名字以「文件夹」「路径」「位置」结尾的文字项写 pickFile，不另放一个选择按钮
    for (const i of items)
      if (i.type === "text" && !i.pickFile && PATH_LABEL.test(i.label.trim()))
        issues.push({ rule: "path-pick", page: page.id, item: i.id, message: `「${i.label}」填的是路径：写 pickFile，输入框和「选择…」画在同一行` });
    // 把后台程序开起来、关掉的开关是这一页的主开关（规则 15）
    for (const i of items)
      if (i.type === "toggle" && !i.lead && RUN_LABEL.test(i.label.trim()))
        issues.push({ rule: "run-lead", page: page.id, item: i.id, message: `「${i.label}」是启动、停止程序的开关：标 lead，放第一段第一项` });

    // 4. 按钮文字动词开头（表上、行上的按钮也算）。
    // 按钮项照设置窗口真的拆法查（splitActionLabel）：没写 `button` 时，拆不出动词按钮上会写成「打开」，
    // 动词表只认 BUTTON_VERBS 的话检查绿了界面照样错（插件那边 18 个按钮这样，2026-12-02）。
    for (const b of buttons) {
      if (b.button) {
        verbIssue(b.id, b.button);
        continue;
      }
      if (options.skipVerb?.has(b.id) || options.skipVerb?.has(`${page.id}:${b.id}`)) continue;
      const shown = splitActionLabel(b.label).button;
      if (shown.startsWith(DEFAULT_BUTTON) && !b.label.trim().startsWith(DEFAULT_BUTTON))
        issues.push({ rule: "button-verb", page: page.id, item: b.id, message: `「${b.label}」设置窗口拆不出动词，按钮上会写成「${shown}」：写明 button（如 button: "同步"，label 写这一项是什么），或把动词加进 shared/action-label.ts 的 VERBS` });
    }
    for (const item of items) for (const a of actionsOf(item)) verbIssue(a.id, a.label);

    // 排版（docs/settings-layout.md）：红字按钮放一组最后、名字里不用 emoji、说明露着的那句一行内
    for (const section of page.sections) {
      let danger: SettingItem | null = null;
      let lastStep: string | undefined;
      for (const item of section.items) {
        if (item.heading || item.inStep !== lastStep) danger = null;
        lastStep = item.inStep;
        if (isDangerItem(item)) danger ??= item;
        else if (danger && JSON.stringify(item.visibleIf) === JSON.stringify(danger.visibleIf)) {
          // 显示条件不一样的（换了接口才出来的那几项）不算排在它后面
          issues.push({ rule: "danger-last", page: page.id, item: danger.id, message: `「${danger.label}」是删、断开的按钮，后面还有「${item.label}」：挪到这一组最后` });
          danger = null;
        }
      }
    }
    for (const section of page.sections) {
      if (isPhraseName(section.title)) issues.push({ rule: "plain-name", page: page.id, message: `段名「${section.title}」像一句话：写成二到四字的名词（docs/ui-wording.md §3.1）` });
    }
    for (const item of items) {
      const named = [item.type === "action" ? undefined : item.label, "heading" in item ? item.heading : undefined].filter((n): n is string => typeof n === "string");
      for (const n of named) if (isPhraseName(n)) issues.push({ rule: "plain-name", page: page.id, item: item.id, message: `「${n}」像一句话：名字写成二到四字的名词（docs/ui-wording.md §3.1）` });
      if (EMOJI.test(item.label)) issues.push({ rule: "label-emoji", page: page.id, item: item.id, message: `「${item.label}」名字里有 emoji：去掉，要图标用设置窗口的线条图标` });
      const help = "help" in item ? item.help : undefined;
      if (help) {
        const lead = helpLead(help);
        if ([...lead].length > MAX_HELP_LEAD) issues.push({ rule: "help-length", page: page.id, item: item.id, message: `「${item.label}」的说明第一句 ${[...lead].length} 个字：砍到 ${MAX_HELP_LEAD} 字以内（一行），细节放后面几句（收在「更多」里）` });
      }
    }

    // 设置详情页的排版（docs/settings-layout.md §6，2026-12-23 全页过一遍后补的）
    const shown = (i: SettingItem) => !("visibleIf" in i && i.visibleIf);
    const isTable = (i: SettingItem) => i.type === "list" || i.type === "lines";
    // 一页上两行同名（「文件夹 [选择…]」「文件夹 [输入框]」；「Bot [启动]」「Bot [停止]」）：分不清谁是谁，多半是一件事拆了两行
    const seen = new Map<string, SettingItem>();
    for (const item of items) {
      // 有显示条件的（换了选项才出来）可能本来就是二选一，不算
      if (!shown(item) || "group" in item && item.group) continue;
      const name = shownName(item).trim();
      if ([...name].length < 2) continue;
      const before = seen.get(name);
      if (before) issues.push({ rule: "same-label", page: page.id, item: item.id, message: `这一页有两行都叫「${name}」（${before.id}、${item.id}）：一件事并成一行（现状写成按钮项的值），不是一件事就起不一样的名字` });
      else seen.set(name, item);
    }
    for (const section of page.sections) {
      // 现状和它的按钮拆成两行（「版本 还没检查」「新版本 [检查更新]」）：按钮项可以带值，并成一行（规则 1）
      section.items.forEach((item, n) => {
        const next = section.items[n + 1];
        if (item.type !== "status" || item.link || next?.type !== "action" || next.heading || next.inStep !== item.inStep || !shown(item) || !shown(next)) return;
        const a = item.label.trim();
        const b = shownName(next).trim();
        if (b === "" ? !next.help : a.includes(b) || b.includes(a))
          issues.push({ rule: "split-row", page: page.id, item: next.id, message: `「${item.label}」是现状，下一行「${next.label}」是它的按钮：并成一行，现状写成按钮项的值` });
      });
      // 段名和里面唯一一项重名（「深浅色 / 深浅色」「Live2D 工作台 / Live2D 工作台」）：一个名字说两遍
      const only = section.items.length === 1 ? section.items[0] : undefined;
      if (only && !isTable(only) && section.title && !isFolded(section) && shownName(only).trim() === section.title.trim())
        issues.push({ rule: "echo-title", page: page.id, item: only.id, message: `「${section.title}」这一段只有一项、还和段同名：并进相邻的段，或者段不要标题` });
      // 选项的解释写在说明第一句里（「正式版：验收过才更新…」）：露着的那句常常在讲没选的那个。
      // 写进选项的 detail，选中哪个露哪句（规则 10）
      for (const item of section.items) {
        if (item.type !== "select" || !item.help) continue;
        const lead = helpLead(item.help);
        const hit = item.options.find((o) => lead.startsWith(`${o.label.replace(/[（(].*$/, "")}：`));
        if (!hit) continue;
        const message = `「${item.label}」的说明第一句在讲选项「${hit.label}」：每个选项的解释写进它的 detail（选中哪个露哪句），help 只写这一项管什么`;
        issues.push({ rule: "option-help", page: page.id, item: item.id, message });
      }
    }
    {
      // 一页好几段都只有一项（「开关」「看读数」各一个开关）：一段一张卡片，页面碎成一条一条。并成一段
      const leadFirst = (s: SettingSection) => s.items[0]?.type === "toggle" && s.items[0].lead === true; // 启动块本来就只有一两项
      const thin = page.sections.filter((s) => s.title && !s.steps?.length && !isFolded(s) && s.items.length === 1 && !isTable(s.items[0]) && !leadFirst(s));
      if (thin.length >= 2) issues.push({ rule: "thin-sections", page: page.id, item: thin[1].items[0].id,
        message: `这一页有 ${thin.length} 段只有一项（${thin.map((t) => t.title).join("、")}）：并成一段，要分就用小标题（heading）` });
    }
    if (options.values && page.sections.length > 1) {
      // 摊开的一段太长，后面的块被挤下去（规矩 19）。一步一步的引导（steps）本来就要全摊着
      const height = (i: SettingItem) => {
        const rows = i.type === "list" && Array.isArray(options.values?.[i.id]) ? (options.values[i.id] as unknown[]).length : 0;
        return 1 + (rows > LIST_MAX ? LIST_SHOWN + 1 : rows);
      };
      for (const section of page.sections) {
        if (isFolded(section) || section.steps?.length) continue;
        const tall = section.items.filter(shown).reduce((n, i) => n + height(i), 0);
        if (tall <= MAX_SECTION) continue;
        const message = `「${section.title}」摊开有 ${tall} 行，后面的块被挤下去：合起来（fold），右边用 summary 写一句现在的设置（最多 ${MAX_SECTION} 行）`;
        issues.push({ rule: "tall-section", page: page.id, item: section.items[0].id, message });
      }
    }
    if (options.values) {
      for (const item of items) {
        const value = options.values[item.id];
        if (typeof value !== "string" || (item.type !== "status" && item.type !== "action")) continue;
        const max = item.help ? MAX_STATUS : MAX_STATUS_ALONE;
        const w = textWidth(value);
        if (w <= max) continue;
        const message = `「${item.label}」的值约 ${w} 个字宽（「${value.slice(0, 16)}…」）：${item.help ? "有" : "没"}说明的行最多 ${max} 个字，现状写短，怎么办写进说明或黄条`;
        issues.push({ rule: "status-length", page: page.id, item: item.id, message });
      }
    }

    // 6. 按你要做什么分组（规则 6）：摊开的段最多 MAX_OPEN 个；现状（status）只放第一段和合着的段
    if (!options.skipGrouping?.has(page.id)) {
      // 出了问题才展开的段（规则 6 ④：连不上时不合、段里的状态标 attention）：本来就该摊开、该带状态，两条都不算它
      const raised = (s: SettingSection) => s.items.some((i) => "attention" in i && i.attention === true);
      const open = page.sections.filter((s) => s.items.length && !isFolded(s) && !raised(s));
      if (open.length > maxOpen)
        issues.push({ rule: "open-sections", page: page.id, message: `一页摊开了 ${open.length} 段（${open.map((s) => s.title).join("、")}）：最多 ${maxOpen} 段，接线、排障、高级这些合起来（fold）` });
      // 启动块（规矩 17）不算页首：它后面那一段才是放现状的第一段
      const isLaunch = (s: SettingSection) => s.items[0]?.type === "toggle" && s.items[0].lead === true;
      const first = page.sections.find((s) => s.items.length && !isLaunch(s));
      for (const section of page.sections) {
        if (section === first || isLaunch(section) || page.heads?.(section) || isFolded(section) || raised(section)) continue;
        for (const item of section.items.filter(isStateLine))
          issues.push({ rule: "status-place", page: page.id, item: item.id, message: `状态「${item.label}」在「${section.title}」里：现状并成一句放页首（第一段），接线、排障的状态放进合着的段` });
      }
    }
  }
  const kept = options.skipItems ? issues.filter((i) => !options.skipItems!.has(`${i.rule}:${i.item ?? ""}`)) : issues;
  return options.rules ? kept.filter((i) => options.rules!.includes(i.rule)) : kept;
}
