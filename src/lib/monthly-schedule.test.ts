import { describe, expect, it } from "vitest";
import { compareShiftStart } from "./monthly-schedule";

describe("monthly calendar order", () => {
  it("places earlier starts above later starts regardless of period or duration", () => {
    const shifts = [
      { start_time: "19:00", shift_period: "day", hours: 3 },
      { start_time: "13:00", shift_period: "night", hours: 6 },
      { start_time: "07:30", shift_period: null, hours: 6 },
      { start_time: "07:00", shift_period: "day", hours: 12 },
      { start_time: "00:00", shift_period: "night", hours: 1 },
    ];
    expect(shifts.sort(compareShiftStart).map((shift) => shift.start_time)).toEqual([
      "00:00", "07:00", "07:30", "13:00", "19:00",
    ]);
  });
});