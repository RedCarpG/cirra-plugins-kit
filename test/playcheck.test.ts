// playcheck：纯函数（解 PNG、取背景、对比度、归并、发现）不要浏览器；
// 最后一组用命令行跑 test/fixtures/playcheck/shoot.mjs（一页故意埋了毛病），要 playwright，找不到就跳过。

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
// @ts-expect-error 脚本是 .mjs，没有类型
import { decodePng, findings, renderedContrast, ringBackground, settle } from "../lib/playcheck.mjs";
import { tmpBase } from "./tmp.js";

const KIT = fileURLToPath(new URL("..", import.meta.url));

/** 拼一张 RGBA PNG（每行过滤类型都用 filter）。 */
function png(w: number, h: number, at: (x: number, y: number) => number[], filter = 0): Buffer {
  const chunk = (tag: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(tag, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8, ihdr[9] = 6;
  const rows: number[] = [];
  let prev = new Array(w * 4).fill(0);
  for (let y = 0; y < h; y++) {
    const line = Array.from({ length: w }, (_, x) => at(x, y)).flat();
    rows.push(filter);
    for (let i = 0; i < line.length; i++) {
      const a = i >= 4 ? line[i - 4] : 0, b = prev[i];
      rows.push(filter === 1 ? (line[i] - a) & 255 : filter === 2 ? (line[i] - b) & 255 : line[i]);
    }
    prev = line;
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.from(rows))), chunk("IEND", Buffer.alloc(0))]);
}

const pixel = (x: number, y: number) => [x * 10, y * 20, 7, 255];

describe("decodePng", () => {
  for (const f of [0, 1, 2]) {
    it(`解得出过滤类型 ${f} 的行`, () => {
      const img = decodePng(png(5, 4, pixel, f));
      expect([img.w, img.h]).toEqual([5, 4]);
      expect([...img.px.slice((2 * 5 + 3) * 4, (2 * 5 + 3) * 4 + 4)]).toEqual(pixel(3, 2));
    });
  }
});

/** 20×20 的图：底色 bg，中间 [6,6]–[14,14] 是字（fg）。 */
function scene(bg: number[], fg: number[]) {
  const img = decodePng(png(20, 20, (x, y) => (x >= 6 && x < 14 && y >= 6 && y < 14 ? [...fg, 255] : [...bg, 255])));
  return { img, box: [6, 6, 14, 14] };
}

describe("背景和对比度", () => {
  it("背景取字框外面一圈，不取字自己的像素", () => {
    const { img, box } = scene([10, 10, 10], [250, 250, 250]);
    expect(ringBackground(img, box)).toEqual([10, 10, 10]);
  });
  it("within 限制取背景的范围（贴着卡片边的字不取到卡片外面）", () => {
    const img = decodePng(png(20, 20, (x) => (x < 4 ? [0, 0, 0, 255] : [240, 240, 240, 255])));
    expect(ringBackground(img, [4, 6, 12, 12], [4, 0, 20, 20])).toEqual([240, 240, 240]);
  });
  it("字框里实际画出来的像素：黑底白字是 21:1", () => {
    const { img, box } = scene([0, 0, 0], [255, 255, 255]);
    expect(renderedContrast(img, box, [0, 0, 0])).toBeCloseTo(21, 1);
  });
});

describe("settle", () => {
  const base = { errors: [], nonfinite: null, viewport: [100, 100] };
  it("声明的颜色太淡、实际画出来有描边：取高的那个", () => {
    const { img, box } = scene([240, 240, 240], [20, 20, 20]);
    const got = settle({ ...base, texts: [{ where: "canvas", text: "-10", box, px: 20, fg: [250, 250, 250, 1] }] }, img);
    expect(got.texts[0].contrastDeclared).toBeLessThan(1.2);
    expect(got.texts[0].contrast).toBeGreaterThan(10);
  });
  it("同一串字、位置差 6 像素以内只算一条（描边、阴影的重画），不算交叠", () => {
    const got = settle({ ...base, texts: [{ text: "A", box: [0, 0, 10, 10], px: 14 }, { text: "A", box: [1, 1, 11, 11], px: 14 }] }, null);
    expect(got.texts).toHaveLength(1);
    expect(got.overlaps).toHaveLength(0);
  });
  it("两串不同的字框交叠超过小的那个的 1/4 算交叠，少于不算", () => {
    const t = (text: string, box: number[]) => ({ text, box, px: 14 });
    expect(settle({ ...base, texts: [t("甲", [0, 0, 10, 10]), t("乙", [5, 5, 15, 15])] }, null).overlaps).toHaveLength(1);
    expect(settle({ ...base, texts: [t("甲", [0, 0, 10, 10]), t("乙", [8, 8, 18, 18])] }, null).overlaps).toHaveLength(0);
  });
  it("没有截图时对比度记量不了，不当通过", () => {
    const got = settle({ ...base, texts: [{ text: "A", box: [0, 0, 10, 10], px: 14, fg: [0, 0, 0, 1] }] }, null);
    expect(got.texts[0].contrast).toBeNull();
    expect(findings({ name: "x", ...got }).map((r: string[]) => r[1])).toEqual(["not_assessed"]);
  });
});

describe("findings", () => {
  const shot = (texts: object[], extra = {}) => ({ name: "s.png", errors: [], overlaps: [], viewport: [100, 100], texts, ...extra });
  it("阈值照参数", () => {
    const s = shot([{ where: "dom", text: "小", box: [0, 0, 5, 5], px: 11, contrast: 2.5, bg: "rgb(0,0,0)" }]);
    expect(findings(s, { minPx: 12, minContrast: 3 }).map((r: string[]) => r[1])).toEqual(["small", "low"]);
    expect(findings(s, { minPx: 10, minContrast: 2 })).toEqual([]);
  });
  it("禁用的控件不算 low", () => {
    expect(findings(shot([{ where: "dom", text: "悔棋", box: [0, 0, 5, 5], px: 16, contrast: 1.9, disabled: true }]), { minPx: 12, minContrast: 3 })).toEqual([]);
  });
  it("有意做虚跳过的报成 skipped", () => {
    expect(findings(shot([], { blurred: 7 })).map((r: string[]) => r[1])).toEqual(["skipped"]);
  });
});

let hasPlaywright = false;
try {
  createRequire(join(process.cwd(), "x.js"))("playwright");
  hasPlaywright = true;
} catch {}

describe.skipIf(!hasPlaywright)("命令行跑一页埋了毛病的页面", () => {
  it("每种毛病各抓到一处，干净的那页没有发现", () => {
    const out = mkdtempSync(join(tmpBase(), "playcheck-"));
    const r = spawnSync(process.execPath, [join(KIT, "bin", "cirra-kit.mjs"), "playcheck", "--out", out, "--state", "window.__S", "--", join(KIT, "test", "fixtures", "playcheck", "shoot.mjs"), out], { encoding: "utf8", timeout: 120000 });
    expect(r.status, r.stderr).toBe(0);
    const rows = readFileSync(join(out, "playcheck.tsv"), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
    const bad = rows.filter((x) => x[0] === "bad.png");
    const has = (kind: string, text: string) => bad.some((x) => x[1] === kind && x[3].includes(text));
    expect(has("small", "tiny canvas")).toBe(true);
    expect(has("small", "tiny dom text")).toBe(true);
    expect(has("low", "dark on dark")).toBe(true);
    expect(has("low", "faint dom text")).toBe(true);
    expect(has("outside", "runs off the window")).toBe(true);
    expect(has("overlap", "AAAAAAAA")).toBe(true);
    expect(has("nonfinite", "window.__S.hero.y")).toBe(true);
    expect(bad.filter((x) => x[1] === "error").map((x) => x[3]).join("|")).toMatch(/boom from timeout.*|.*console says no/);
    // 不该报的：离屏放大 3 倍的像素字（30px）、被涂掉的、被卡片盖住的、被 overflow 裁掉的
    for (const t of ["pixel x3", "painted over", "under the card", "hidden by overflow", "big white"]) expect(bad.some((x) => x[3].includes(t)), t).toBe(false);
    const texts = JSON.parse(readFileSync(join(out, "playcheck.json"), "utf8")).shots.find((s: { name: string }) => s.name === "bad.png").texts.map((t: { text: string }) => t.text);
    // clip 外面的字没被「clip 里整屏涂」抹掉；clip 不在时整块涂掉的字照样不算
    expect(texts).toContain("outside the clip");
    expect(texts).not.toContain("painted over");
    expect(rows.filter((x) => x[0] === "good.png")).toEqual([]);
    const json = JSON.parse(readFileSync(join(out, "playcheck.json"), "utf8"));
    expect(json.shots.find((s: { name: string }) => s.name === "bad.png").texts.find((t: { text: string }) => t.text === "pixel x3").px).toBe(30);
  }, 150000);
});
