export const TARGET = 0.75;

export function attendancePercent(attended: number, total: number): number {
  if (total <= 0) return 100;
  return (attended / total) * 100;
}

/** Consecutive classes a student must attend to reach 75%. */
export function classesNeeded(attended: number, total: number): number {
  if (total <= 0) return 0;
  // (attended + x) / (total + x) >= 0.75  =>  x >= 3*total - 4*attended
  return Math.max(0, Math.ceil(3 * total - 4 * attended));
}
