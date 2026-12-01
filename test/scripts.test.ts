// 编、打包、复制接口：在临时文件夹里搭一个仓库来试，单插件仓库（根目录有 plugin.json）和多插件仓库（plugins/<id>/）都试。
// build、pack 和命令行；多插件仓库和单插件仓库。

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";
import { tmpDir } from "./tmp.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error 脚本是 .mjs，没有类型
import { buildAll, checkManifest, kitApiVersion } from "../lib/build.mjs";
// @ts-expect-error 脚本是 .mjs，没有类型
import { layoutOf, pluginsOf } from "../lib/layout.mjs";
// @ts-expect-error 脚本是 .mjs，没有类型
import { packAll } from "../lib/pack.mjs";
// @ts-expect-error 脚本是 .mjs，没有类型
import { bodyOf, check, FILES, findDeskpet, sync } from "../lib/sync-api.mjs";

const KIT = fileURLToPath(new URL("..", import.meta.url));
const CLI = join(KIT, "bin", "cirra-kit.mjs");

/** 读 zip 里的文件（只认我们自己打的：deflate、没有数据描述符）。 */
export function unzip(buf: Buffer): Record<string, string> {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const at = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const dataAt = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    out[name] = inflateRawSync(buf.subarray(dataAt, dataAt + size)).toString("utf8");
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

let root: string;
const manifest = { id: "demo", name: "演示", version: "1.2.3", description: "测试用", cirra: { api: "1.0" } };

/** 在 dir 里放一个演示插件（plugin.json、README、两个源文件）。 */
function writeDemo(dir: string) {
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "plugin.json"), JSON.stringify(manifest));
  writeFileSync(join(dir, "README.md"), "# 演示\n");
  writeFileSync(join(dir, "src", "greet.ts"), 'export const greet = (name: string): string => `你好，${name}`;\n');
  writeFileSync(
    join(dir, "src", "index.ts"),
    [
      'import type { CirraHost } from "cirra-plugins-kit/api";',
      'import { greet } from "./greet.js";',
      "export default { activate(cirra: CirraHost) { return greet(cirra.plugin.id); } };",
      "",
    ].join("\n"),
  );
}

beforeEach(() => {
  root = tmpDir("cirra-kit-repo-");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe.each(["workspace", "single"] as const)("build（%s）", (layout) => {
  const pluginDir = () => (layout === "single" ? root : join(root, "plugins", "demo"));
  beforeEach(() => writeDemo(pluginDir()));

  it("认得出布局", () => {
    expect(layoutOf(root)).toBe(layout);
    expect(pluginsOf(root)).toEqual([{ id: "demo", dir: pluginDir(), folder: layout === "single" ? null : "demo" }]);
  });

  it("bundles the entry with its imports into dist/<id>/index.mjs and copies plugin.json and README", async () => {
    const done = await buildAll(root);
    expect(done).toEqual([{ id: "demo", version: "1.2.3", dir: join(root, "dist", "demo") }]);
    expect(JSON.parse(readFileSync(join(root, "dist", "demo", "plugin.json"), "utf8"))).toEqual(manifest);
    expect(existsSync(join(root, "dist", "demo", "README.md"))).toBe(true);
    const mod = await import(pathToFileURL(join(root, "dist", "demo", "index.mjs")).href);
    expect(mod.default.activate({ plugin: { id: "demo" } })).toBe("你好，demo");
    // 路径注释照仓库根写
    const code = readFileSync(join(root, "dist", "demo", "index.mjs"), "utf8");
    expect(code).toContain(layout === "single" ? "// src/greet.ts" : "// plugins/demo/src/greet.ts");
  });

  it("stops on a plugin.json that Cirra would refuse", async () => {
    writeFileSync(join(pluginDir(), "plugin.json"), JSON.stringify({ ...manifest, id: layout === "single" ? "Bad" : "other" }));
    await expect(buildAll(root)).rejects.toThrow(layout === "single" ? /小写字母开头/ : /id 要和文件夹名一样/);
  });

  it("refuses an id the repo does not have", async () => {
    await expect(buildAll(root, ["nope"])).rejects.toThrow(/这个仓库里没有：nope/);
  });

  it("pack: zips dist/<id>/ with plugin.json at the top, without source maps", async () => {
    await buildAll(root);
    const [file] = packAll(root);
    expect(file).toBe(join(root, "packages", "demo-1.2.3.cirraplugin"));
    const files = unzip(readFileSync(file));
    expect(Object.keys(files).sort()).toEqual(["README.md", "index.mjs", "plugin.json"]);
    expect(JSON.parse(files["plugin.json"]!)).toMatchObject({ id: "demo" });
    // 同样的内容打两次一模一样
    const again = packAll(root)[0];
    expect(readFileSync(again).equals(readFileSync(file))).toBe(true);
  });

  it("命令行：build、pack、version", () => {
    const run = (...a: string[]) => spawnSync(process.execPath, [CLI, ...a], { cwd: root, encoding: "utf8" });
    const b = run("build");
    expect(b.stderr).toBe("");
    expect(b.stdout).toContain("demo 1.2.3");
    expect(run("pack").stdout).toContain("demo-1.2.3.cirraplugin");
    expect(run("version").stdout).toMatch(/cirra-plugins-kit \d+\.\d+\.\d+，接口 \d+\.\d+/);
    const bad = run("nope");
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("不认识的命令");
  });
});

describe("checkManifest", () => {
  it("checks the api version against the kit's copy in api/", () => {
    expect(checkManifest("demo", manifest, "1.0")).toEqual([]);
    expect(checkManifest(null, { ...manifest, id: "anything" }, "1.0")).toEqual([]);
    expect(checkManifest("demo", { ...manifest, cirra: { api: "1.1" } }, "1.0")[0]).toMatch(/对不上/);
    expect(checkManifest("demo", { ...manifest, cirra: { api: "2.0" } }, "1.3")[0]).toMatch(/对不上/);
    expect(checkManifest("demo", { ...manifest, version: "1" }, "1.0")).toEqual(["version 要像 1.0.0"]);
    expect(kitApiVersion()).toMatch(/^\d+\.\d+$/);
  });
});

describe("sync-api", () => {
  const copyApi = () => {
    mkdirSync(join(root, "api"));
    for (const name of FILES as string[]) if (existsSync(join(KIT, "api", name))) writeFileSync(join(root, "api", name), readFileSync(join(KIT, "api", name)));
  };

  it("compares the copies without their header, and notices a hand edit", () => {
    copyApi();
    const fake = join(root, "deskpet");
    mkdirSync(join(fake, "sidecar", "src", "shared"), { recursive: true });
    for (const name of FILES as string[]) {
      if (existsSync(join(root, "api", name))) writeFileSync(join(fake, "sidecar", "src", "shared", name), bodyOf(readFileSync(join(root, "api", name), "utf8")));
    }
    expect(check(root, fake)).toEqual([]);
    writeFileSync(join(root, "api", "plugin-api.ts"), `${readFileSync(join(root, "api", "plugin-api.ts"), "utf8")}\n// 改了一行\n`);
    expect(check(root, fake)).toEqual(["plugin-api.ts"]);
  });

  it("skips a file the main line only added in a later API version, and drops the stale copy here", () => {
    copyApi();
    const fake = join(root, "deskpet");
    const shared = join(fake, "sidecar", "src", "shared");
    mkdirSync(shared, { recursive: true });
    for (const name of FILES as string[]) if (name !== "plugin-api-theme.ts") writeFileSync(join(shared, name), name === "plugin-api.ts" ? 'export const PLUGIN_API = "1.32";\n' : "// x\n");
    writeFileSync(join(root, "api", "plugin-api-theme.ts"), "// 旧的\n");
    expect(sync(root, fake).api).toBe("1.32");
    expect(existsSync(join(root, "api", "plugin-api-theme.ts"))).toBe(false);
    expect(check(root, fake)).toEqual([]);
    writeFileSync(join(shared, "plugin-api.ts"), 'export const PLUGIN_API = "1.34";\n');
    expect(() => sync(root, fake)).toThrow(/plugin-api-theme/);
  });

  it("drops the deeds copy when the main line is older than API 1.37", () => {
    copyApi();
    const fake = join(root, "deskpet");
    const shared = join(fake, "sidecar", "src", "shared");
    mkdirSync(shared, { recursive: true });
    for (const name of FILES as string[]) if (name !== "plugin-api-deeds.ts") writeFileSync(join(shared, name), name === "plugin-api.ts" ? 'export const PLUGIN_API = "1.36";\n' : "// x\n");
    writeFileSync(join(root, "api", "plugin-api-deeds.ts"), "// old\n");
    expect(sync(root, fake).api).toBe("1.36");
    expect(existsSync(join(root, "api", "plugin-api-deeds.ts"))).toBe(false);
  });

  it("refuses to copy, and check reports it, when an API file imports a file that is not in FILES", () => {
    const fake = join(root, "deskpet");
    const shared = join(fake, "sidecar", "src", "shared");
    mkdirSync(shared, { recursive: true });
    for (const name of FILES as string[]) writeFileSync(join(shared, name), name === "plugin-api.ts" ? 'export const PLUGIN_API = "1.47";\nimport type { X } from "./plugin-api-new.js";\n' : "// x\n");
    expect(() => sync(root, fake)).toThrow(/plugin-api-new\.ts/);
    expect(check(root, fake)).toContain("plugin-api-new.ts");
  });

  it("finds cirra-deskpet next to the repo or one folder up, and says so when it is nowhere", () => {
    const deskpet = (dir: string) => {
      mkdirSync(join(dir, "sidecar", "src", "shared"), { recursive: true });
      writeFileSync(join(dir, "sidecar", "src", "shared", "plugin-api.ts"), 'export const PLUGIN_API = "1.50";\n');
      return dir;
    };
    const kit = join(root, "work", "plugins", "kit");
    mkdirSync(kit, { recursive: true });
    expect(() => findDeskpet(kit)).toThrow(/找不到 cirra-deskpet（试过/);
    const up = deskpet(join(root, "work", "cirra-deskpet"));
    expect(findDeskpet(kit)).toBe(up);
    const beside = deskpet(join(root, "work", "plugins", "cirra-deskpet"));
    expect(findDeskpet(kit)).toBe(beside);
    // 明说的不对就报错，不退回去猜旁边的
    expect(() => findDeskpet(kit, { from: join(root, "nowhere") })).toThrow(/--from 指的/);
    expect(() => findDeskpet(kit, { env: join(root, "nowhere") })).toThrow(/CIRRA_DESKPET/);
    expect(findDeskpet(kit, { from: up, env: join(root, "nowhere") })).toBe(up);
  });

  it("check-api fails with 'not found', not 'different', when there is no cirra-deskpet", () => {
    const kit = join(root, "alone", "kit");
    mkdirSync(kit, { recursive: true });
    const env = { ...process.env, CIRRA_DESKPET: "" };
    const r = spawnSync(process.execPath, [CLI, "check-api"], { cwd: kit, env, encoding: "utf8" });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/找不到 cirra-deskpet/);
    expect(r.stderr).not.toMatch(/不一样/);
  });

  it("api/SOURCE.json matches the copies", () => {
    const source = JSON.parse(readFileSync(join(KIT, "api", "SOURCE.json"), "utf8"));
    expect(source.api).toBe(kitApiVersion());
    expect(readFileSync(join(KIT, "api", "plugin-api.ts"), "utf8")).toContain(`提交 ${source.commit}`);
  });
});
