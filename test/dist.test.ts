// 发布准备（lib/dist.mjs）和 index.json 的格式（lib/dist-index.ts）：在临时文件夹里搭一个有几个演示插件的仓库来试。
// cirra-kit dist：编、打包、查包、写 index.json；几个仓库发到同一份 index.json；单插件仓库。

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpDir } from "./tmp.js";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkDistIndex, DIST_INDEX_FORMAT, parseDistIndex } from "../lib/dist-index.js";
// @ts-expect-error 脚本是 .mjs，没有类型
import { distAll, parseDistArgs, readExclude, urlOf } from "../lib/dist.mjs";
const NOW = new Date("2026-11-14T00:00:00Z");

let root: string;
let out: string;

function addPlugin(id: string, extra: Record<string, unknown> = {}, code = "export default { activate() {} };\n") {
  const dir = join(root, "plugins", id);
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(
    join(dir, "plugin.json"),
    JSON.stringify({ id, name: `演示 ${id}`, version: "1.0.0", description: "测试用", uses: ["测试"], official: true, cirra: { api: "1.0" }, ...extra }),
  );
  writeFileSync(join(dir, "src", "index.ts"), code);
}

beforeEach(() => {
  root = tmpDir("cirra-dist-repo-");
  out = join(root, "out");
  addPlugin("alpha", {
    group: "工作",
    permissions: { network: ["api.example.com"], speaksElsewhere: true },
    accounts: [{ secret: "alpha.token", label: "Alpha 密钥", help: "不该进列表" }],
  });
  addPlugin("beta", { game: { stage: "window", window: "w" }, contributes: { windows: [{ id: "w", title: "演示", page: "web/index.html" }] } });
  addPlugin("gamma", { official: false });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const run = (opts: Record<string, unknown> = {}) => distAll({ root, out, now: NOW, ...opts });

describe("dist", () => {
  it("writes a valid index.json with official plugins only, and packages whose sha256 matches", async () => {
    const { index, commands } = await run();
    const text = readFileSync(join(out, "index.json"), "utf8");
    expect(checkDistIndex(JSON.parse(text))).toEqual([]);
    expect(parseDistIndex(text)).toEqual(index);
    expect(index.format).toBe(DIST_INDEX_FORMAT);
    expect(index.generatedAt).toBe("2026-11-14T00:00:00.000Z");
    expect(index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha", "beta"]);
    const alpha = index.plugins[0];
    expect(alpha).toMatchObject({
      name: "演示 alpha",
      version: "1.0.0",
      group: "工作",
      uses: ["测试"],
      api: "1.0",
      permissions: { network: ["api.example.com"], speaksElsewhere: true },
      accounts: [{ label: "Alpha 密钥" }],
      official: true,
      url: "https://github.com/RedCarpG/cirra-plugins-dist/releases/download/alpha-v1.0.0/alpha-1.0.0.cirraplugin",
    });
    expect(index.plugins[1].group).toBeUndefined();
    // 小游戏（plugin.json 有 game）写 game: true，别的不写这一项
    expect(alpha.game).toBeUndefined();
    expect(index.plugins[1].game).toBe(true);
    for (const p of index.plugins) {
      const pkg = readFileSync(join(out, "release", `${p.id}-${p.version}.cirraplugin`));
      expect(p.size).toBe(pkg.length);
      expect(p.sha256).toBe(createHash("sha256").update(pkg).digest("hex"));
    }
    expect(existsSync(join(out, "release", "gamma-1.0.0.cirraplugin"))).toBe(false);
    expect(readFileSync(join(out, "release", ".gitignore"), "utf8")).toMatch(/^\*$/m);
    expect(commands).toHaveLength(2);
    expect(commands[0]).toContain("gh release create alpha-v1.0.0 release/alpha-1.0.0.cirraplugin -R RedCarpG/cirra-plugins-dist");
  });

  it("leaves out what dist.exclude.json lists, and refuses to --only an excluded or unofficial plugin", async () => {
    writeFileSync(join(root, "dist.exclude.json"), JSON.stringify({ "//": "说明", exclude: ["beta"] }));
    expect(readExclude(root)).toEqual(["beta"]);
    const { index } = await run();
    expect(index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha"]);
    await expect(run({ only: ["beta"] })).rejects.toThrow(/beta（在 dist\.exclude\.json 里）/);
    await expect(run({ only: ["gamma"] })).rejects.toThrow(/gamma（official 不是 true）/);
    writeFileSync(join(root, "dist.exclude.json"), JSON.stringify({ exclude: ["nope"] }));
    await expect(run()).rejects.toThrow(/这个仓库没有的：nope/);
  });

  it("--only updates one plugin and keeps the others; a plugin that became excluded drops out", async () => {
    await run();
    writeFileSync(join(root, "plugins", "alpha", "src", "index.ts"), "export default { activate() { return 2; } };\n");
    const pj = JSON.parse(readFileSync(join(root, "plugins", "alpha", "plugin.json"), "utf8"));
    writeFileSync(join(root, "plugins", "alpha", "plugin.json"), JSON.stringify({ ...pj, version: "1.0.1" }));
    const { index, commands } = await run({ only: ["alpha"] });
    expect(index.plugins.map((p: { id: string; version: string }) => `${p.id}@${p.version}`)).toEqual(["alpha@1.0.1", "beta@1.0.0"]);
    expect(commands).toHaveLength(1);
    writeFileSync(join(root, "dist.exclude.json"), JSON.stringify({ exclude: ["beta"] }));
    const again = await run({ only: ["alpha"] });
    expect(again.index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha"]);
    expect(again.commands).toEqual([]); // alpha 1.0.1 已经有 Release 了
  });

  it("refuses a changed package under a version already published", async () => {
    await run();
    writeFileSync(join(root, "plugins", "beta", "src", "index.ts"), "export default { activate() { return 3; } };\n");
    await expect(run()).rejects.toThrow(/beta：1\.0\.0 已经发过，内容变了/);
  });

  it("refuses to write anything when a package carries private paths, tokens or private strings", async () => {
    addPlugin("leaky", {}, 'export const where = "D:/Users/zhang3/secret.txt";\nexport const t = "ghp_' + "a".repeat(36) + '";\nexport default { activate() {} };\n'); // scan:allow（故意造的假路径、假令牌）
    writeFileSync(join(root, "plugins", "leaky", "README.md"), "联系 someone@private.example\n");
    const err = await run({ privateStrings: ["someone@private.example"] }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toMatch(/leaky：index\.mjs：Windows 的个人路径/);
    expect(err.message).toMatch(/leaky：index\.mjs：GitHub 令牌/);
    expect(err.message).toMatch(/leaky：README\.md：有私人的字/);
  });

  it("finds a Chinese private string even after esbuild escapes it", async () => {
    addPlugin("named", {}, 'export const who = "王小明";\nexport default { activate() { return who; } };\n');
    expect(readFileSync(join(root, "plugins", "named", "src", "index.ts"), "utf8")).toContain("王小明");
    await expect(run({ only: ["named"], privateStrings: ["王小明"] })).rejects.toThrow(/named：index\.mjs：有私人的字/);
    expect(existsSync(join(out, "index.json"))).toBe(false);
  });

  it("warns about bundled dependencies without an open-source license", async () => {
    const pkg = join(root, "node_modules", "closed-lib");
    mkdirSync(pkg, { recursive: true });
    writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: "closed-lib", version: "1.0.0", license: "UNLICENSED", type: "module", main: "index.js" }));
    writeFileSync(join(pkg, "index.js"), "export const x = 1;\n");
    addPlugin("uses-closed", {}, 'import { x } from "closed-lib";\nexport default { activate() { return x; } };\n');
    const { plugins } = await run({ only: ["uses-closed"] });
    expect(plugins[0].packages).toEqual(["closed-lib"]);
    expect(plugins[0].warnings[0]).toMatch(/没有开源许可的依赖 closed-lib（license: UNLICENSED）/);
  });

  it("keeps the entries other repos published, and drops one only on --remove", async () => {
    // 另一个仓库先发了 zeta
    const other = tmpDir("cirra-dist-other-");
    try {
      mkdirSync(join(other, "src"), { recursive: true });
      writeFileSync(join(other, "plugin.json"), JSON.stringify({ id: "zeta", name: "Z", version: "2.0.0", official: true, cirra: { api: "1.0" } }));
      writeFileSync(join(other, "src", "index.ts"), "export default { activate() {} };\n");
      await distAll({ root: other, out, now: NOW });
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
    const full = await run();
    expect(full.index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha", "beta", "zeta"]);
    expect(full.others).toEqual(["zeta"]);
    const only = await run({ only: ["beta"] });
    expect(only.index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha", "beta", "zeta"]);
    await expect(run({ remove: ["alpha"] })).rejects.toThrow(/alpha 在这个仓库里/);
    const removed = await run({ only: ["beta"], remove: ["zeta"] });
    expect(removed.index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha", "beta"]);
    expect(removed.removed).toEqual(["zeta"]);
  });

  it("works in a single-plugin repo and only touches its own entry", async () => {
    await run();
    const single = tmpDir("cirra-dist-single-");
    try {
      mkdirSync(join(single, "src"), { recursive: true });
      writeFileSync(join(single, "plugin.json"), JSON.stringify({ id: "solo", name: "独", version: "0.1.0", official: true, game: { stage: "window", window: "w" }, cirra: { api: "1.0" } }));
      writeFileSync(join(single, "src", "index.ts"), "export default { activate() {} };\n");
      const before = JSON.parse(readFileSync(join(out, "index.json"), "utf8"));
      const { index, commands } = await distAll({ root: single, out, only: ["solo"], now: NOW });
      expect(index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha", "beta", "solo"]);
      expect(index.plugins.filter((p: { id: string }) => p.id !== "solo")).toEqual(before.plugins);
      expect(commands).toEqual([expect.stringContaining("gh release create solo-v0.1.0")]);
    } finally {
      rmSync(single, { recursive: true, force: true });
    }
  });

  it("a plugin that changed its id lists the old one as formerIds and replaces the old entry", async () => {
    // 另一个仓库发过旧 id 的 oldname，后来这个插件搬进来、改成 alpha
    const other = tmpDir("cirra-dist-old-");
    try {
      mkdirSync(join(other, "src"), { recursive: true });
      writeFileSync(join(other, "plugin.json"), JSON.stringify({ id: "oldname", name: "旧", version: "1.0.0", official: true, cirra: { api: "1.0" } }));
      writeFileSync(join(other, "src", "index.ts"), "export default { activate() {} };\n");
      await distAll({ root: other, out, now: NOW });
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
    const pj = JSON.parse(readFileSync(join(root, "plugins", "alpha", "plugin.json"), "utf8"));
    writeFileSync(join(root, "plugins", "alpha", "plugin.json"), JSON.stringify({ ...pj, migrate: { ids: ["oldname", "oldname", "alpha", "Bad Id"] } }));
    const { index, removed } = await run({ only: ["alpha"] });
    expect(index.plugins.map((p: { id: string }) => p.id)).toEqual(["alpha"]);
    expect(index.plugins[0].formerIds).toEqual(["oldname"]);
    expect(removed).toEqual(["oldname"]);
    expect(checkDistIndex(index)).toEqual([]);
    // 旧 id 还是这个仓库里的另一个插件：不发
    writeFileSync(join(root, "plugins", "beta", "plugin.json"), JSON.stringify({ ...pj, id: "beta", migrate: { ids: ["alpha"] } }));
    await expect(run({ only: ["beta"] })).rejects.toThrow(/beta：migrate\.ids 的 alpha 还是这个仓库里的另一个插件/);
  });

  it("parses the command line", () => {
    expect(parseDistArgs(["--out", "x", "--only", "a,b", "--only", "c", "--remove", "z", "--repo", "o/r"])).toEqual({ out: "x", only: ["a", "b", "c"], remove: ["z"], repo: "o/r" });
    expect(() => parseDistArgs(["--out"])).toThrow(/后面要跟一个值/);
    expect(() => parseDistArgs(["--what"])).toThrow(/不认识/);
  });

  it("builds download urls from the repo", () => {
    expect(urlOf("o/r", "a", "1.2.3")).toBe("https://github.com/o/r/releases/download/a-v1.2.3/a-1.2.3.cirraplugin"); // scan:allow（占位仓库）
  });
});

describe("dist-index", () => {
  const good = {
    format: 1,
    generatedAt: "2026-11-14T00:00:00.000Z",
    plugins: [
      { id: "a1", name: "A", description: "", version: "1.0.0", uses: [], api: "1.6", permissions: { future: 1 }, accounts: [], size: 10, sha256: "0".repeat(64), url: "https://x/y", official: true, extra: "不认识的字段不算错" },
    ],
  };
  it("accepts a good index and ignores unknown fields", () => {
    expect(checkDistIndex(good)).toEqual([]);
    expect(checkDistIndex({ ...good, plugins: [{ ...good.plugins[0], game: true }] })).toEqual([]);
    expect(checkDistIndex({ ...good, plugins: [{ ...good.plugins[0], formerIds: ["a0"] }] })).toEqual([]);
  });
  it("lists every problem", () => {
    const bad = { ...good, plugins: [{ ...good.plugins[0], sha256: "ABC", url: "http://x", accounts: [{}], game: "yes" }, good.plugins[0]] };
    const problems = checkDistIndex(bad);
    expect(problems).toEqual([
      "plugins[0].accounts 要是 [{ label }]",
      "plugins[0].sha256 要是 64 位小写十六进制",
      "plugins[0].url 要是 https 地址",
      "plugins[0].game 写了要是 true/false",
      "plugins[1].id a1 重复了",
    ]);
    expect(checkDistIndex({ ...good, plugins: [{ ...good.plugins[0], formerIds: ["X"] }] })).toEqual(["plugins[0].formerIds 写了要是别的插件 id"]);
    const renamed = { ...good.plugins[0], id: "b1", formerIds: ["a1"] };
    expect(checkDistIndex({ ...good, plugins: [good.plugins[0], renamed] })).toEqual(["plugins[1].formerIds 的 a1 还在列表里"]);
    expect(checkDistIndex({ ...good, format: 2 })).toEqual(["format 是 2，这里只认 1"]);
    expect(() => parseDistIndex(JSON.stringify({ ...good, plugins: {} }))).toThrow(/plugins 要是数组/);
  });
});
