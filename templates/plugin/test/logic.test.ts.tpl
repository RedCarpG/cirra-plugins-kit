import { describe, expect, it } from "vitest";
import { greeting } from "../src/logic.js";

describe("{{id}} · logic", () => {
  it("有名字就带上名字", () => {
    expect(greeting("  Cirra ")).toBe("你好，Cirra。");
  });
  it("没名字就只问好", () => {
    expect(greeting("   ")).toBe("你好。");
  });
});
