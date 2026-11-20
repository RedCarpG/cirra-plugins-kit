// 测试用的临时文件夹放在工具包的 node_modules/.cache 底下，不放系统临时目录：
// 有的环境（比如带沙箱的本机会话）不让 esbuild 往系统临时目录写，放在仓库里哪都一样能跑；node_modules 本来就不进 git。
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export function tmpBase(): string {
  const base = join(fileURLToPath(new URL("..", import.meta.url)), "node_modules", ".cache", "cirra-kit-test");
  mkdirSync(base, { recursive: true });
  return base;
}
