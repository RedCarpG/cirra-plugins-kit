// cirra-kit new：在临时仓库里各生成一个插件和一个小游戏，查文件齐全、plugin.json 过 build 的检查、生成的测试能跑、
// 不合法的 id 和已存在的拒绝、单插件仓库里不用。
// cirra-kit new：生成的文件齐、生成的代码能编。
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error 脚本是 .mjs，没有类型
import { buildAll, checkManifest, kitApiVersion } from "../lib/build.mjs";
// @ts-expect-error 脚本是 .mjs，没有类型
import { checkArgs, nextSteps, scaffold } from "../lib/new.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const PLUGIN_FILES = ["CHANGELOG.md", "README.md", "package.json", "plugin.json", "src/index.ts", "src/logic.ts", "test/index.test.ts", "test/logic.test.ts", "web/icon.svg"];
const GAME_FILES = [
  "CHANGELOG.md", "CLAUDE.md", "README.md", "docs/README.md", "docs/decisions.md", "package.json", "plugin.json",
  "src/index.ts", "src/rules.ts", "test/balance/.gitkeep", "test/index.test.ts", "test/rules.test.ts",
  "web/cover.svg", "web/icon.svg", "web/index.html",
];

let root: string;
const read = (...p: string[]) => readFileSync(join(root, ...p), "utf8");
const manifestOf = (id: string) => JSON.parse(read("plugins", id, "plugin.json"));
const api = (): string => kitApiVersion();

beforeEach(() => {
  // 放在仓库的 node_modules 底下，生成的测试才找得到 vitest
  const base = join(REPO, "node_modules", ".cache");
  mkdirSync(base, { recursive: true });
  root = mkdtempSync(join(base, "new-test-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("scaffold", () => {
  it("plugin：文件齐全、plugin.json 过检查、版本和接口版本照仓库", () => {
    const files = scaffold(root, "plugin", "demo-a", { name: "演示" });
    expect(files).toEqual([...PLUGIN_FILES].sort());
    for (const f of files) expect(existsSync(join(root, "plugins", "demo-a", f))).toBe(true);
    const m = manifestOf("demo-a");
    expect(m).toMatchObject({ id: "demo-a", name: "演示", version: "0.1.0", official: true, permissions: {}, cirra: { api: api() } });
    expect(m.game).toBeUndefined();
    expect(checkManifest("demo-a", m, api())).toEqual([]);
    expect(read("plugins", "demo-a", "package.json")).toContain('"@cirra-plugins/demo-a"');
  });

  it("game：另外有 game 段、web、CLAUDE.md、docs、平衡门槛的说明", () => {
    const files = scaffold(root, "game", "demo-b", { name: "试玩" });
    expect(files).toEqual([...GAME_FILES].sort());
    const m = manifestOf("demo-b");
    expect(checkManifest("demo-b", m, api())).toEqual([]);
    expect(m.game).toMatchObject({ stage: "window", window: "main", cover: "web/cover.svg" });
    expect(m.game.tags.length).toBeGreaterThan(0);
    expect(m.contributes.windows.map((w: { id: string }) => w.id)).toContain(m.game.window);
    expect(read("plugins", "demo-b", "test/balance/.gitkeep")).toContain("test:balance");
    expect(read("plugins", "demo-b", "docs/decisions.md")).toContain("报哪些事迹");
    expect(read("plugins", "demo-b", "docs/decisions.md")).toContain("认哪些凭证");
  });

  it("game 的 CLAUDE.md 不超过 3000 字，带「做什么读哪篇」表和不互相 import 的规矩", () => {
    scaffold(root, "game", "demo-b");
    const text = read("plugins", "demo-b", "CLAUDE.md");
    expect([...text].length).toBeLessThanOrEqual(3000);
    expect(text).toContain("做什么读哪篇");
    expect(text).toContain("不互相 import");
    expect(text).toContain("id");
  });

  it("两种的入口都写了规矩，没有留着没填的 {{ }}", () => {
    scaffold(root, "plugin", "demo-a");
    scaffold(root, "game", "demo-b");
    for (const id of ["demo-a", "demo-b"]) {
      expect(read("plugins", id, "src/index.ts")).toContain("不互相 import");
      for (const f of id === "demo-a" ? PLUGIN_FILES : GAME_FILES) {
        if (f.endsWith(".gitkeep")) continue;
        expect(read("plugins", id, f), `${id}/${f}`).not.toMatch(/\{\{\w+\}\}/);
      }
    }
  });

  it("不给 --name 就用 id", () => {
    scaffold(root, "plugin", "demo-a");
    expect(manifestOf("demo-a").name).toBe("demo-a");
  });

  it("生成的两种都能编", async () => {
    scaffold(root, "plugin", "demo-a");
    scaffold(root, "game", "demo-b");
    const done = await buildAll(root);
    expect(done.map((d: { id: string }) => d.id)).toEqual(["demo-a", "demo-b"]);
    expect(existsSync(join(root, "dist", "demo-b", "web", "index.html"))).toBe(true);
  });

  it("单插件仓库里不用", () => {
    writeFileSync(join(root, "plugin.json"), "{}");
    expect(checkArgs(root, "game", "demo-c")).toMatch(/单插件仓库/);
  });
});

describe("拒绝", () => {
  it.each(["Demo", "1demo", "demo_x", "d", "demo x", "../x", "", "demo/x", "中文"])("id「%s」不合法", (id) => {
    expect(checkArgs(root, "plugin", id)).toMatch(/id|缺/);
    expect(() => scaffold(root, "plugin", id)).toThrow();
    expect(existsSync(join(root, "plugins"))).toBe(false);
  });
  it("种类不对", () => {
    expect(checkArgs(root, "widget", "demo-a")).toMatch(/plugin 或 game/);
  });
  it("已存在就拒绝，也不动里面的东西", () => {
    mkdirSync(join(root, "plugins", "demo-a"), { recursive: true });
    writeFileSync(join(root, "plugins", "demo-a", "keep.txt"), "x");
    expect(() => scaffold(root, "game", "demo-a")).toThrow(/已经有了/);
    expect(readFileSync(join(root, "plugins", "demo-a", "keep.txt"), "utf8")).toBe("x");
    expect(existsSync(join(root, "plugins", "demo-a", "plugin.json"))).toBe(false);
  });
  it("生成两遍，第二遍拒绝", () => {
    scaffold(root, "plugin", "demo-a");
    expect(() => scaffold(root, "plugin", "demo-a")).toThrow(/已经有了/);
  });
});

describe("接下来做什么", () => {
  it("写了改 plugin.json、代码地图、build、vitest", () => {
    const text = nextSteps("plugin", "demo-a").join("\n");
    expect(text).toContain("plugins/demo-a/plugin.json");
    expect(text).toContain("代码地图");
    expect(text).toContain("npm run build -- demo-a");
    expect(text).toContain("npx vitest run plugins/demo-a");
    expect(text).toContain("不互相 import");
  });
});

describe("生成的单元测试能跑", () => {
  it.each(["plugin", "game"])("%s", (kind) => {
    scaffold(root, kind, "demo-run");
    const vitest = join(REPO, "node_modules", "vitest", "vitest.mjs");
    writeFileSync(join(root, "vitest.config.mjs"), "export default {};\n");
    // GitHub Actions 设了 FORCE_COLOR：不关颜色的话「Tests」和数字之间夹着颜色控制字符，下面的正则对不上
    const env = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" };
    const r = spawnSync(process.execPath, [vitest, "run", "--root", root], { encoding: "utf8", timeout: 120_000, env });
    // eslint-disable-next-line no-control-regex
    expect((r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, "")).toMatch(/Tests\s+\d+ passed/);
    expect(r.status).toBe(0);
  }, 150_000);
});
