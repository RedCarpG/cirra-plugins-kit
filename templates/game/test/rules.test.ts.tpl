import { describe, expect, it } from "vitest";
import { scoreOf } from "../src/rules.js";

describe("{{id}} · rules", () => {
  it("分数收成非负整数", () => {
    expect(scoreOf(12.7)).toBe(12);
    expect(scoreOf(-3)).toBe(0);
  });
  it("坏数据当 0", () => {
    expect(scoreOf("abc")).toBe(0);
    expect(scoreOf(NaN)).toBe(0);
    expect(scoreOf(undefined)).toBe(0);
  });
});
