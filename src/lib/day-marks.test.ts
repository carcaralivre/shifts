import { expect, it } from "vitest";
import { nextDayMark } from "./day-marks";

it("cycles an unmarked day to gray, then red, then unmarked in either calendar view", () => {
  expect(nextDayMark(null)).toBe("gray");
  expect(nextDayMark("gray")).toBe("red");
  expect(nextDayMark("red")).toBeNull();
});