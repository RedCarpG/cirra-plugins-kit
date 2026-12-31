// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/action-label.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 按钮项（type: "action"）拆成「左边的名字」和「右边按钮上的字」（docs/settings-scan.md §2）：
// 能点的都在右边，左边只写这一项是什么。纯函数，不碰 DOM。

/** 开头是这些动词的：动词上按钮，后面的当名字。长的排前面（「再看一次」先于「再」这种）。 */
const VERBS = [
  "再看一次", "再查一次", "换一个", "打开", "添加", "清空", "清掉", "重启", "导入", "导出", "安装", "卸载", "新建", "删除", "删掉",
  "解除", "恢复", "开始", "停止", "下载", "更新", "试听", "退回", "填", "选", "调", "玩", "不用", "用",
].sort((a, b) => b.length - a.length);

/** 整个就是一个动作、没有宾语的：按钮上照写，左边不写名字（只写说明）。 */
const BARE = new Set(["试一下", "再查一次", "重试", "登录", "安装", "导入", "改名", "取消", "关掉", "让她说", "试听", "重新认识", "现在播报", "从文件装"]);

/** 删东西的动词：名字照写整句（「清空对话记录」），删的是什么要看得清；按钮上写动词。 */
const DANGER = new Set(["清空", "清掉", "清除", "删除", "删掉", "移除", "卸载", "解除", "断开"]);

/** 按钮项是不是删东西、断开的（开头是 DANGER 里的动词）：设置窗口画成红字。 */
export function isDangerLabel(label: string): boolean {
  const core = label.trim();
  return [...DANGER].some((v) => core.startsWith(v));
}

/** 一个字的动词上按钮太单薄，写成两个字（「调…」→「调整…」）。 */
const VERB_TEXT: Record<string, string> = { 调: "调整", 选: "选择", 填: "填写" };

/** 拆不出动词时按钮上写什么。 */
export const DEFAULT_BUTTON = "打开";

export interface ActionLabel {
  /** 左边的名字；空的就只写说明（「试一下」这种本身就是动作的）。 */
  name: string;
  /** 按钮上的字。 */
  button: string;
}

/** 末尾的「…」「...」（点了还要再填、再选）：从名字上拿掉，跟到按钮上。 */
function splitEllipsis(text: string): [string, string] {
  const m = /(…|\.\.\.)$/.exec(text.trim());
  return m ? [text.trim().slice(0, -m[1].length).trim(), "…"] : [text.trim(), ""];
}

/** 按钮项的名字和按钮上的字。`button` 是设置描述里写明的（项的 button 字段），有就用它，名字照 label。 */
export function splitActionLabel(label: string, button?: string): ActionLabel {
  const [core, dots] = splitEllipsis(label);
  if (button) {
    const [b] = splitEllipsis(button);
    return { name: core === b ? "" : core, button };
  }
  if (BARE.has(core)) return { name: "", button: core + dots };
  for (const verb of VERBS) {
    if (!core.startsWith(verb)) continue;
    // 动词后面的宾语：去掉开头的空格、标点；删东西的名字照写整句
    const name = core.slice(verb.length).replace(/^[\s，、：:]+/, "");
    if (name) return { name: DANGER.has(verb) ? core : name, button: (VERB_TEXT[verb] ?? verb) + dots };
  }
  return { name: core, button: DEFAULT_BUTTON + dots };
}

export interface ActionVerb {
  /** 开头认出来的动词（「开始」「清空」），本身就是动作的写整句（「重试」「取消」）；认不出是空的。 */
  verb: string;
  /** 动词后面做的是什么（「专注 25 分钟」「对话记录」）；没有是空的。 */
  object: string;
}

/** 按钮上的动词和它的宾语（她做完说什么用，src/settings/announce-kind.ts）。和 splitActionLabel 认同一张动词表。 */
export function actionVerb(label: string, button?: string): ActionVerb {
  const [core] = splitEllipsis(label);
  if (button) {
    const [b] = splitEllipsis(button);
    const verb = VERBS.find((v) => b.startsWith(v)) ?? (BARE.has(b) ? b : "");
    return { verb, object: core === b ? "" : core };
  }
  // 整个就是一个动词（表格一行上的「删除」「打开」「清掉」）
  if (BARE.has(core) || VERBS.includes(core)) return { verb: core, object: "" };
  for (const verb of VERBS) {
    if (!core.startsWith(verb)) continue;
    const object = core.slice(verb.length).replace(/^[\s，、：:]+/, "");
    if (object) return { verb, object };
  }
  return { verb: "", object: core };
}
