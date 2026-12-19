// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/settings-guidelines.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 设置页规范的自动检查（docs/settings-guidelines.md）：输入一份设置描述，输出不合规矩的地方。纯 TS，不碰 Node，
// 插件仓库以后通过 kit 复用同一份。主线的卡口在 scripts/settings-guidelines.e2e.test.ts。

import { DEFAULT_BUTTON, isDangerLabel, splitActionLabel } from "./action-label.js";
import type { ActionDef, SettingItem, SettingSection, SettingsSchema } from "./settings-schema.js";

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
  | "help-length";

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
  "再", "填", "调", "玩", "不用", "钉", "做", "清掉", "删掉",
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

const startsWithVerb = (text: string, verbs: readonly string[]) => verbs.some((v) => text.startsWith(v));

function actionsOf(item: SettingItem): ActionDef[] {
  if (item.type === "list") return [...(item.actions ?? []), ...(item.rowActions ?? [])];
  if (item.type === "lines") return item.actions ?? [];
  return [];
}

export function checkSettingsSchema(schema: SettingsSchema, options: GuidelineOptions = {}): GuidelineIssue[] {
  return pagesOf(schema).flatMap((page) => checkPage(page, options));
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

    // 2. 有窗口的页：第一个按钮是「打开…」主操作
    const windowButtons = buttons.filter((b) => b.window || options.windowItems?.includes(b.id));
    if (windowButtons.length) {
      const first = buttons[0];
      const target = windowButtons[0];
      if (first !== target) issues.push({ rule: "open-first", page: page.id, item: target.id, message: `有窗口的页要把「${buttonText(target)}」放在所有按钮最前面` });
      else if (!first.primary || !buttonText(first).startsWith("打开")) issues.push({ rule: "open-first", page: page.id, item: first.id, message: `打开窗口的按钮「${buttonText(first)}」要写成「打开…」并标 primary` });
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
    for (const item of items) {
      if (EMOJI.test(item.label)) issues.push({ rule: "label-emoji", page: page.id, item: item.id, message: `「${item.label}」名字里有 emoji：去掉，要图标用设置窗口的线条图标` });
      const help = "help" in item ? item.help : undefined;
      if (help) {
        const lead = helpLead(help);
        if ([...lead].length > MAX_HELP_LEAD) issues.push({ rule: "help-length", page: page.id, item: item.id, message: `「${item.label}」的说明第一句 ${[...lead].length} 个字：砍到 ${MAX_HELP_LEAD} 字以内（一行），细节放后面几句（收在「更多」里）` });
      }
    }

    // 6. 按你要做什么分组（规则 6）：摊开的段最多 MAX_OPEN 个；现状（status）只放第一段和合着的段
    if (!options.skipGrouping?.has(page.id)) {
      // 出了问题才展开的段（规则 6 ④：连不上时不合、段里的状态标 attention）：本来就该摊开、该带状态，两条都不算它
      const raised = (s: SettingSection) => s.items.some((i) => "attention" in i && i.attention === true);
      const open = page.sections.filter((s) => s.items.length && !isFolded(s) && !raised(s));
      if (open.length > maxOpen)
        issues.push({ rule: "open-sections", page: page.id, message: `一页摊开了 ${open.length} 段（${open.map((s) => s.title).join("、")}）：最多 ${maxOpen} 段，接线、排障、高级这些合起来（fold）` });
      const first = page.sections.find((s) => s.items.length);
      for (const section of page.sections) {
        if (section === first || page.heads?.(section) || isFolded(section) || raised(section)) continue;
        for (const item of section.items.filter(isStateLine))
          issues.push({ rule: "status-place", page: page.id, item: item.id, message: `状态「${item.label}」在「${section.title}」里：现状并成一句放页首（第一段），接线、排障的状态放进合着的段` });
      }
    }
  }
  return options.rules ? issues.filter((i) => options.rules!.includes(i.rule)) : issues;
}
