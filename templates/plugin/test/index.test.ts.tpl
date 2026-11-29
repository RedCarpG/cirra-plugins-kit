// 入口：activate 不出错、plugin.json 和文件夹对得上。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CirraHost } from "cirra-plugins-kit/api";
import plugin from "../src/index.js";

const manifest = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));

describe("{{id}} · 入口", () => {
  it("plugin.json 的 id 是 {{id}}", () => {
    expect(manifest.id).toBe("{{id}}");
  });
  it("activate 不出错", async () => {
    const logs: unknown[][] = [];
    const cirra = { log: { info: (...a: unknown[]) => logs.push(a), warn: () => {}, error: () => {} } } as unknown as CirraHost;
    await plugin.activate(cirra);
    expect(logs.length).toBeGreaterThan(0);
  });
});
