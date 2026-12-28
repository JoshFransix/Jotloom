import { describe, expect, it } from "vitest";
import { when } from "./when";

describe("when", () => {
  const now = new Date(2026, 11, 28, 9, 0).getTime();
  const at = (...date: [number, number, number, number, number]) =>
    when(new Date(...date).getTime(), now);

  it("gets less exact with age", () => {
    expect(at(2026, 11, 28, 0, 5)).toMatch(/\d:05|00:05/);
    expect(at(2026, 11, 27, 23, 59)).toBe("Yesterday");
    expect(at(2026, 11, 26, 9, 0)).toMatch(/26/);
    expect(at(2026, 11, 26, 9, 0)).not.toMatch(/2026/);
    expect(at(2025, 11, 26, 9, 0)).toMatch(/2025/);
  });

  it("copes with a clock that runs ahead", () => {
    expect(at(2026, 11, 29, 9, 0)).toMatch(/00/);
  });
});
