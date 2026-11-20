// {{name}} 的纯函数：不碰 cirra、不碰文件、不碰时钟，输入什么就输出什么，测试直接引。
// 规则、算法、解析、拼句子都放这里；index.ts 只负责把它接到 cirra.*。

/** 例子：一句问候。改成这个插件真正的逻辑。 */
export function greeting(who: string): string {
  const name = who.trim();
  return name ? `你好，${name}。` : "你好。";
}
