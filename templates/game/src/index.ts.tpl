// {{name}}（{{id}}，小游戏）。
// 规矩：这里只接线——开关小窗、收发页面的消息、记成绩、报事迹；规则放 rules.ts 这类纯函数文件，测试直接引。
// 页面在 web/（main.js 也只接线，新逻辑放新的 wire-<名>.js）。花钱、加东西这类存档的事走后台记账，页面不直接改存档。
// 能用什么只看 cirra-plugins-kit/api（工具包里 api/plugin-api.ts）的 CirraHost；没有的能力先去主线加进接口，别在这里绕。
// 插件之间不互相 import，只经 cirra.* 往来；插件 id（{{id}}）定了不改，存档按 id 存。

import type { CirraHost, CirraPlugin } from "cirra-plugins-kit/api";
import { RECORD, scoreOf } from "./rules.js";

/** plugin.json 的 contributes.windows 和 game.window 里写的那个小窗 id。 */
export const WINDOW = "main";

const plugin: CirraPlugin = {
  activate(cirra: CirraHost) {
    // 开一局：小窗已经由主线开好了
    cirra.games.onStart(() => {
      cirra.windows.post(WINDOW, { type: "start" });
    });
    // 页面发来的：{ type: "done", points } 一局完了
    cirra.windows.onMessage(WINDOW, (data) => {
      const msg = data as { type?: string; points?: number } | null;
      if (msg?.type !== "done") return;
      const score = scoreOf(msg.points);
      cirra.games.record({ name: RECORD, value: score, better: "higher" });
      cirra.games.round({ summary: `这一局得了 ${score} 分。` });
    });
    cirra.games.onStop(() => cirra.windows.close(WINDOW));
  },
};

export default plugin;
