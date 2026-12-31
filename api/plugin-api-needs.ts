// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-needs.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 插件的前提条件（plugin.json 的 needs，接口 1.68 起能写成一张表，docs/plugins.md §9.75）。插件仓库 sync-api 一起复制。

/** 一项前提：Cirra 的另一个插件（plugin 写 id），或者 Cirra 以外的软件、服务（app 写名字）。 */
export type PluginNeed = ({ plugin: string; name: string; app?: undefined } | { app: string; plugin?: undefined; name?: undefined }) & {
  /** must 必须有（不写也是）：没有就不能打开，它关了自己也停下等着；better 有了更好用：缺了照常用。 */
  level?: "must" | "better";
  /** 有了它多什么，一句话，直接给你看（「从发货邮件里自动认出单号」）。 */
  why?: string;
};

/** 写一个名字是老写法：外部的东西，必须有。 */
export function needsOf(m: { needs?: string | readonly PluginNeed[] }): PluginNeed[] {
  if (!m.needs) return [];
  return typeof m.needs === "string" ? [{ app: m.needs }] : [...m.needs];
}

export const isMust = (n: PluginNeed): boolean => n.level !== "better";

/** 每个插件必须先开着的那几个插件。互相绕成一圈的，圈里的都不当必须（不然谁也开不了），记在 loops。 */
export function mustGraph(list: readonly { id: string; needs?: string | readonly PluginNeed[] }[]): { must: Map<string, string[]>; loops: string[] } {
  const raw = new Map(list.map((m) => [m.id, needsOf(m).flatMap((n) => (n.plugin && isMust(n) ? [n.plugin] : []))]));
  const reaches = (from: string, to: string): boolean => {
    const seen = new Set<string>();
    const queue = [from];
    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
      if (id === to) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...(raw.get(id) ?? []));
    }
    return false;
  };
  const loops = new Set<string>();
  const must = new Map<string, string[]>();
  for (const [id, deps] of raw)
    must.set(id, deps.filter((dep) => {
      const loop = reaches(dep, id);
      if (loop) loops.add(id);
      return !loop;
    }));
  return { must, loops: [...loops].sort() };
}
