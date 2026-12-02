export type PeriodValue = "day" | "night" | null;
export type TimeRange = { start: string; end: string };

const pad = (n: number) => String(n).padStart(2, "0");

export function addHours(start: string, hours: number): string {
  const [h = 0, m = 0] = start.split(":").map(Number);
  const total = (((h * 60 + m + Math.round(hours * 60)) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Default schedule: day starts 07:00, night 19:00, lasting the type's hours. */
export function defaultTimes(hours: number | null | undefined, period: PeriodValue): TimeRange | null {
  if (!hours || !period) return null;
  const start = period === "day" ? "07:00" : "19:00";
  return { start, end: addHours(start, hours) };
}

/** Custom times on the shift win; otherwise fall back to the type/period default. */
export function resolveTimes(
  shift: { start_time: string | null; end_time: string | null; shift_period: PeriodValue },
  typeHours: number | null | undefined,
): TimeRange | null {
  if (shift.start_time && shift.end_time) return { start: shift.start_time, end: shift.end_time };
  return defaultTimes(typeHours, shift.shift_period);
}

/** End at or before start means the shift ends on the next day. */
export const endsNextDay = (r: TimeRange) => r.end <= r.start;
