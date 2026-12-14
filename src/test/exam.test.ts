import { describe, expect, it } from "vitest";
import { daysUntil } from "@/lib/exam";

describe("exam countdown", () => {
  const today = new Date(2026, 11, 14);
  it("counts days ahead", () => expect(daysUntil("2026-12-24", today)).toBe(10));
  it("is 0 on exam day", () => expect(daysUntil("2026-12-14", today)).toBe(0));
  it("is negative after", () => expect(daysUntil("2026-12-13", today)).toBe(-1));
});
