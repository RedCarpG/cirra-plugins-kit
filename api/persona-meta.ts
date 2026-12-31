// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/persona-meta.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 人设开头那一小段（docs/persona-lines.md §3）：写在 persona.md 最前面、用 --- 夹着，读人设时去掉，不进提示词。
// 现在只认 temperament（性格，按顺序一到两个）。插件登记台词时可以按这几种性格各备几句（PluginLineKind.variants），
// Cirra 按当前人设的性格挑最近的那一版。三方约定：主线、插件接口、工具包都用这一份名字。

/** 四种性格：温柔、傲娇、沉稳、活泼。 */
export const TEMPERAMENTS = ["gentle", "tsundere", "calm", "lively"] as const;
export type Temperament = (typeof TEMPERAMENTS)[number];

/** 界面上、给插件作者看的名字。 */
export const TEMPERAMENT_LABELS: Record<Temperament, string> = {
  gentle: "温柔",
  tsundere: "傲娇",
  calm: "沉稳",
  lively: "活泼",
};

const isTemperament = (v: string): v is Temperament => (TEMPERAMENTS as readonly string[]).includes(v);

export interface PersonaMeta {
  /** 去掉开头那段以后的人设全文（进提示词的就是这些）。 */
  body: string;
  /** 性格，按顺序；没写、写错的不算。 */
  temperament: Temperament[];
}

/** 拆开人设：开头的 `---` 一段读出性格，剩下的是正文。没有这一段就整篇都是正文、没有性格。 */
export function parsePersona(text: string): PersonaMeta {
  const src = text.replace(/^\uFEFF/, "");
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return { body: src.trim(), temperament: [] };
  const temperament: Temperament[] = [];
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^\s*temperament\s*:\s*(.*)$/.exec(line);
    if (!kv) continue;
    for (const raw of kv[1].split(/[,，、\s]+/)) {
      const t = raw.trim().toLowerCase();
      if (isTemperament(t) && !temperament.includes(t)) temperament.push(t);
    }
  }
  return { body: src.slice(m[0].length).trim(), temperament: temperament.slice(0, 2) };
}

/** 插件登记的性格版本只留认识的性格、每句是字符串的；一句都没有回 undefined。 */
export function cleanVariants(raw: unknown): Partial<Record<Temperament, string[]>> | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
  const out: Partial<Record<Temperament, string[]>> = {};
  for (const [key, lines] of Object.entries(raw as Record<string, unknown>)) {
    if (!isTemperament(key) || !Array.isArray(lines)) continue;
    const kept = lines.filter((l): l is string => typeof l === "string" && l.trim() !== "");
    if (kept.length > 0) out[key] = kept;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** 拼进一种台词里用：有认识的性格版本就是 { variants }，没有就是 {}。 */
export function lineVariants(raw: unknown): { variants?: Partial<Record<Temperament, string[]>> } {
  const variants = cleanVariants(raw);
  return variants ? { variants } : {};
}
