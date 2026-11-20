// cirra-plugin-kit/checks：图标封面、设置位置两项检查。从 cirra-plugins 的 scripts/pictures.test.ts、place-names.test.ts 搬来（2026-11-20）。

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpBase } from "./tmp.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { badPlaceNames, pictureProblems, pictureSize, placeNameProblems } from "../lib/checks.js";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpBase(), "cirra-kit-checks-"));
  mkdirSync(join(dir, "web"));
  mkdirSync(join(dir, "src"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const svg = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"></svg>`;
const manifest = (extra: Record<string, unknown>) => writeFileSync(join(dir, "plugin.json"), JSON.stringify({ id: "demo", ...extra }));

describe("pictureProblems", () => {
  it("passes a square icon and a 16:9 cover in web/", () => {
    writeFileSync(join(dir, "web", "icon.svg"), svg(64, 64));
    writeFileSync(join(dir, "web", "cover.svg"), svg(1600, 900));
    manifest({ icon: "web/icon.svg", game: { cover: "web/cover.svg", coverPixelated: true } });
    expect(pictureProblems(dir)).toEqual([]);
  });

  it("lists what is wrong", () => {
    writeFileSync(join(dir, "web", "icon.svg"), svg(64, 32));
    writeFileSync(join(dir, "web", "cover.svg"), svg(100, 100));
    manifest({ icon: "web/icon.svg", game: { cover: "web/cover.svg", coverPixelated: "yes" } });
    expect(pictureProblems(dir)).toEqual(["icon：web/icon.svg 要正方形（现在 64×32）", "cover：web/cover.svg 要 16:9（现在 100×100）", "game.coverPixelated 要是 true/false"]);
    manifest({ icon: "../icon.svg", game: { cover: "web/missing.png" } });
    expect(pictureProblems(dir)).toEqual(["icon：../icon.svg 要是 web/ 里的 png、svg、webp，不能有 ..", "cover：web/missing.png 不在"]);
    manifest({ game: { coverPixelated: true } });
    expect(pictureProblems(dir)).toEqual(["game.coverPixelated 要和 game.cover 一起写"]);
  });
});

describe("pictureSize", () => {
  it("reads png, svg and webp headers", () => {
    const png = Buffer.alloc(24);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
    png.write("IHDR", 12, "ascii");
    png.writeUInt32BE(640, 16);
    png.writeUInt32BE(360, 20);
    expect(pictureSize("a.png", png)).toEqual({ w: 640, h: 360 });
    expect(pictureSize("a.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">'))).toEqual({ w: 1600, h: 900 });
    expect(pictureSize("a.svg", Buffer.from('<svg width="64" height="64">'))).toEqual({ w: 64, h: 64 });
    const webp = Buffer.alloc(30);
    webp.write("RIFF", 0, "ascii");
    webp.write("WEBPVP8X", 8, "ascii");
    webp.writeUIntLE(63, 24, 3);
    webp.writeUIntLE(63, 27, 3);
    expect(pictureSize("a.webp", webp)).toEqual({ w: 64, h: 64 });
    expect(pictureSize("a.png", Buffer.from("not a png"))).toBeNull();
  });
});

describe("插件写的设置位置", () => {
  it("认得出对的、错的；注释不算", () => {
    expect(badPlaceNames("在「提醒 ▸ 提醒方式」里改；去「扩展 ▸ 插件 ▸ 邮件」", "x")).toEqual([]);
    expect(badPlaceNames("在【Cirra ▸ 共用记忆】里看", "x")).toEqual(["x：「Cirra ▸ 共用记忆」"]);
    expect(badPlaceNames("去【扩展 ▸ 快递】里看看", "x")).toEqual(["x：「扩展 ▸ 快递」"]);
    expect(badPlaceNames("// 以前在「应用 ▸ 日常」", "x")).toEqual([]);
  });

  it("查插件文件夹里的 .ts 和 plugin.json，不查测试", () => {
    manifest({ description: "在「扩展 ▸ 快递」里" });
    writeFileSync(join(dir, "src", "a.ts"), 'export const s = "去「提醒 ▸ 免打扰」";\nexport const t = "【通知 ▸ 提醒】";\n');
    mkdirSync(join(dir, "test"));
    writeFileSync(join(dir, "test", "a.test.ts"), 'const s = "【通知 ▸ 提醒】";\n');
    expect(placeNameProblems(dir).sort()).toEqual(["plugin.json：「扩展 ▸ 快递」", "src/a.ts：「通知 ▸ 提醒」"]);
  });
});
