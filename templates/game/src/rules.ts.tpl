// {{name}} 的规则（纯函数）：不碰 cirra、不碰文件、不碰时钟，测试直接引。
// 页面也要用的规则放 web/ 里（.js + .d.ts），这里放只有后台用的。

/** 成绩的名字（「扩展 ▸ 小游戏」那一行）。 */
export const RECORD = "最高分";

/** 例子：把页面报来的分数收成整数，坏数据当 0。改成这个游戏真正的规则。 */
export function scoreOf(points: unknown): number {
  const n = typeof points === "number" && Number.isFinite(points) ? Math.floor(points) : 0;
  return Math.max(0, n);
}
