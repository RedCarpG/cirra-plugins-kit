// {{name}}（{{id}}）。
// 规矩：这里只接线——把 cirra.* 的能力和纯函数接起来；规则、算法、解析一律放 logic.ts 这类纯函数文件，测试直接引它们。
// 能用什么只看 cirra-plugins-kit/api（工具包里 api/plugin-api.ts）的 CirraHost；没有的能力先去主线加进接口，别在这里绕。
// 插件之间不互相 import，只经 cirra.* 往来（凭证、事迹按插件 id 认）；插件 id（{{id}}）定了不改，存档按 id 存。
// 数据只写 cirra.data.path() 给的文件夹；要账号、key 的写进 plugin.json 的 accounts，值用 cirra.secrets。

import type { CirraHost, CirraPlugin } from "cirra-plugins-kit/api";
import { greeting } from "./logic.js";

const plugin: CirraPlugin = {
  activate(cirra: CirraHost) {
    cirra.log.info(greeting("{{name}}"));
  },
};

export default plugin;
