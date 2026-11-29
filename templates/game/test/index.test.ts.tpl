// 入口：一局完了记成绩、报小结；plugin.json 的 game 段对得上窗口。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CirraHost } from "cirra-plugins-kit/api";
import plugin, { WINDOW } from "../src/index.js";

const manifest = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));

describe("{{id}} · 入口", () => {
  it("game.window 是 contributes.windows 里的一个", () => {
    expect(manifest.contributes.windows.map((w: { id: string }) => w.id)).toContain(manifest.game.window);
    expect(manifest.game.window).toBe(WINDOW);
  });
  it("一局完了记成绩、报小结", async () => {
    const records: unknown[] = [];
    const rounds: unknown[] = [];
    let onMsg: (d: unknown) => void = () => {};
    const cirra = {
      games: { onStart: () => () => {}, onStop: () => () => {}, record: (r: unknown) => (records.push(r), true), round: (r: unknown) => rounds.push(r) },
      windows: { post: () => true, close: () => {}, onMessage: (_id: string, fn: (d: unknown) => void) => ((onMsg = fn), () => {}) },
    } as unknown as CirraHost;
    await plugin.activate(cirra);
    onMsg({ type: "done", points: 7 });
    expect(records).toEqual([{ name: "最高分", value: 7, better: "higher" }]);
    expect(rounds).toHaveLength(1);
  });
});
