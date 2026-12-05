import type { DayMarkType } from "@/lib/medical-data";

export function nextDayMark(mark: DayMarkType | null): DayMarkType | null {
  return mark === null ? "gray" : mark === "gray" ? "red" : null;
}