// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-mail.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 别的插件按条件从邮件插件拿邮件（接口 1.68，docs/plugins.md §9.75，插件仓库 docs/mail-page.md §4）。插件仓库 sync-api 一起复制。
// 条件写在 plugin.json 的 permissions.mail，打开插件前 Cirra 照条件写给你看；运行时只能说「要哪一条」，不能临时改条件。
// 「对不对得上」「裁成哪几行」两个函数邮件插件和主线各跑一遍，用的是同一份。纯 TS，不碰 Node。

/** 给多少：header 只有发件人、标题、时间；lines 再加正文里写着那些词的行和下一行；text 正文文字。附件都不给。 */
export type PluginMailGive = "header" | "lines" | "text";

export interface PluginMailRule {
  /** 小写字母、数字、短横线；cirra.mail.onMail 用它说要哪一条。 */
  id: string;
  /** 给你看的名字（「发货通知」）。 */
  label: string;
  /** 发件人：带点的是网站（"ups.com"，连它的子域名），不带点的是名字或地址里的词。from、subject 中一个就算，至少写一个。 */
  from?: string[];
  /** 标题里的词。不分大小写和重音；拉丁字母的词从词头比起（"expedie" 对得上 "expédiée"）。 */
  subject?: string[];
  /** 发件人或标题里有这些词就不算。 */
  not?: string[];
  give: PluginMailGive;
  /** give 是 lines 时：正文里有这些词的行和下一行。 */
  lines?: string[];
  /** 最多往回补几天，1–30。 */
  days: number;
}

export interface PluginMailPermission {
  /** 从邮件插件拿哪几种邮件（接口 1.68），最多 5 条。改了要你再同意一次。 */
  mail?: PluginMailRule[];
}

/** 交到插件手里的一封。没有邮箱地址，发件人只给名字和网站。 */
export interface PluginMail {
  /** 认重复用。 */
  key: string;
  rule: string;
  from: string;
  /** 发件人地址 @ 后面那一段。 */
  domain: string;
  subject: string;
  /** 收到的时间（ms）。 */
  at: number;
  text?: string;
}

/** ok 能用；missing 没装邮件插件；off 装了没打开；no-account 还没加邮箱；paused 你在邮件插件里关了这一条；error 连不上（reason 写为什么）。 */
export type PluginMailStatus = { state: "ok" | "missing" | "off" | "no-account" | "paused" | "error"; reason?: string };

/** 谁在要哪一条（主线告诉邮件插件的）。 */
export interface PluginMailReader {
  plugin: string;
  name: string;
  rule: PluginMailRule;
}

/** 邮件插件交给主线的一封：主线照条件再查一遍、裁一遍，地址只留网站，再交给那个插件。 */
export interface PluginMailOffer {
  key: string;
  from: { name: string; address: string };
  subject: string;
  at: number;
  text?: string;
}

export interface PluginMailProvider {
  /** 现在有哪些插件在要（变了再叫一次，给的是全部）。deliver 回 false 是没交到（插件刚关、太频繁），别记成给过。 */
  watch(readers: readonly PluginMailReader[], deliver: (plugin: string, rule: string, mails: readonly PluginMailOffer[]) => boolean): void;
  find(reader: PluginMailReader, days: number): Promise<readonly PluginMailOffer[]>;
  /** 现在能不能用。reader 是问的那个插件、那一条。 */
  status(reader?: { plugin: string; rule: string }): PluginMailStatus;
  /** 你在那个插件自己的设置里开、关了这一条（接口 1.69）：和「谁在用邮件」里的开关是同一个。 */
  setOn?(plugin: string, rule: string, on: boolean): void;
}

export interface PluginMailHost {
  /** 新来的、关机期间补上的，一批一起给（补上好几封时只叫一次）。rule 要写在 permissions.mail 里。回撤掉的。 */
  onMail(rule: string, fn: (mails: PluginMail[]) => void): () => void;
  /** 往回找，同样只有符合条件的；days 不超过那一条写的。一分钟最多 6 次。没有邮件插件时是空的。 */
  find(rule: string, options?: { days?: number }): Promise<PluginMail[]>;
  status(rule?: string): PluginMailStatus;
  onStatus(fn: (status: PluginMailStatus) => void): () => void;
  /**
   * 你在插件自己的设置里开、关这一条（接口 1.69）。和邮件插件「谁在用邮件」里的是同一个开关，两边一起变；关着时 status 是 paused。
   * 关随时能关；开只在你亲手改设置、或者对她说的时候行。回 false 是没改成（邮件插件没开、版本旧，或者不是你要开的）。
   */
  setOn(rule: string, on: boolean): boolean;
  /** 只给邮件插件：plugin.json 写 "provides": ["mail"]。同时只有一个，先来的算。changed：能不能用变了时叫。 */
  provide(provider: PluginMailProvider): { changed(): void; stop(): void };
}

export const MAIL_RULE_LIMITS = { rules: 5, words: 80, word: 40, days: 30, text: 4000, line: 300 } as const;

const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const LATIN = /[a-z0-9]/;

/** 有没有这个词。拉丁字母、数字开头的要在词头（"sale" 对不上 "jerusalem"），中文哪里都行。 */
function has(hay: string, word: string): boolean {
  const w = plain(word).trim();
  if (!w) return false;
  const head = LATIN.test(w[0]!);
  for (let i = hay.indexOf(w); i >= 0; i = hay.indexOf(w, i + 1)) if (!head || i === 0 || !LATIN.test(hay[i - 1]!)) return true;
  return false;
}

export const mailDomain = (address: string): string => plain(address.slice(address.lastIndexOf("@") + 1)).replace(/[^a-z0-9.-]/g, "");

/** 这一封对不对得上这一条（只看发件人和标题）。 */
export function matchMailRule(rule: PluginMailRule, mail: { from: { name: string; address: string }; subject: string }): boolean {
  const domain = mailDomain(mail.from.address);
  const sender = plain(`${mail.from.name} ${mail.from.address}`);
  const subject = plain(mail.subject);
  if (rule.not?.some((w) => has(sender, w) || has(subject, w))) return false;
  const from = rule.from?.some((f) => (f.includes(".") ? domain === plain(f) || domain.endsWith(`.${plain(f)}`) : has(sender, f)));
  return Boolean(from) || Boolean(rule.subject?.some((w) => has(subject, w)));
}

/** 正文裁成这一条允许的：裁过的再裁一遍还是一样。header 的、裁完没有的是 undefined。 */
export function cutMail(rule: PluginMailRule, text: string | undefined): string | undefined {
  if (!text || rule.give === "header") return undefined;
  if (rule.give === "text") return text.slice(0, MAIL_RULE_LIMITS.text).trim() || undefined;
  const lines = text.split(/\r?\n/).map((l) => l.trim().slice(0, MAIL_RULE_LIMITS.line).trim()).filter(Boolean);
  const hit = lines.map((l) => (rule.lines ?? []).some((w) => has(plain(l), w)));
  const out: string[] = [];
  let size = 0;
  for (const [i, line] of lines.entries()) {
    if (!hit[i] && !hit[i - 1]) continue;
    size += line.length + 1;
    if (size > MAIL_RULE_LIMITS.text) break;
    out.push(line);
  }
  return out.length ? out.join("\n") : undefined;
}
