// 测试用的临时文件夹放在工具包的 node_modules/.cache 底下，不放系统临时目录：
// 有的环境（比如带沙箱的本机会话）不让 esbuild 往系统临时目录写，放在仓库里哪都一样能跑；node_modules 本来就不进 git。
// 用 tmpDir 建的跑完自己删（以前漏删的攒在系统临时目录里，扫一遍都会卡住）。只给测试用（引了 vitest）。
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, onTestFinished } from "vitest";

export function tmpBase(): string {
  const base = join(fileURLToPath(new URL("..", import.meta.url)), "node_modules", ".cache", "cirra-kit-test");
  mkdirSync(base, { recursive: true });
  return base;
}

const pending = new Set<string>();

function remove(dir: string): void {
  pending.delete(dir);
  // 删不掉（Windows 上偶尔还有句柄没放）就算了，别因为清理让测试变红
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    /* 留着 */
  }
}

// 这个文件是测试文件收集时引进来的：在这里登记的 afterAll 管整个测试文件，兜住文件顶层、describe、beforeAll 里建的
afterAll(() => {
  for (const dir of [...pending]) remove(dir);
});
process.once("exit", () => {
  for (const dir of [...pending]) remove(dir);
});

/** 在 tmpBase() 底下建 `<prefix>XXXXXX`：在测试里（含 beforeEach）建的这个测试跑完就删，别处建的整个测试文件跑完删。 */
export function tmpDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpBase(), prefix));
  pending.add(dir);
  try {
    onTestFinished(() => remove(dir));
  } catch {
    /* 不在测试里：等文件跑完的 afterAll */
  }
  return dir;
}
