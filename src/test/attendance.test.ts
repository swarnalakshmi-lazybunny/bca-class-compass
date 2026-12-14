import { describe, expect, it } from "vitest";
import { attendancePercent, classesNeeded } from "@/lib/attendance";

describe("75% rule", () => {
  it("needs 0 classes at or above 75%", () => {
    expect(classesNeeded(3, 4)).toBe(0);
  });
  it("counts consecutive classes needed below 75%", () => {
    expect(classesNeeded(5, 10)).toBe(10); // 15/20 = 75%
    expect(classesNeeded(0, 1)).toBe(3);
  });
  it("computes percent", () => {
    expect(attendancePercent(1, 2)).toBe(50);
  });
});
