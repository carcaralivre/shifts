export type PeriodValue = "day" | "night" | null;
export type TimeRange = { start: string; end: string };

const pad = (n: number) => String(n).padStart(2, "0");

export function addHours(start: string, hours: number): string {
  const [h = 0, m = 0] = start.split(":").map(Number);
  const total = (((h * 60 + m + Math.round(hours * 60)) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Default schedule by type duration (user rules):
 * 5h and 3h start at 19:00 regardless of period; 6h day 07–13, night 13–19;
 * no period counts as day; other durations: day starts 07:00, night 19:00.
 */
export function defaultTimes(hours: number | null | undefined, period: PeriodValue): TimeRange | null {
  if (!hours) return null;
  if (hours === 5 || hours === 3) return { start: "19:00", end: addHours("19:00", hours) };
  // No period marked: treat as day (user choice).
  const night = period === "night";
  const start = hours === 6 ? (night ? "13:00" : "07:00") : night ? "19:00" : "07:00";
  return { start, end: addHours(start, hours) };
}

/** Custom times on the shift win; otherwise fall back to the type/period default. */
export function resolveTimes(
  shift: { start_time: string | null; end_time: string | null; shift_period: PeriodValue },
  typeHours: number | null | undefined,
  typeStart?: string | null,
): TimeRange {
  if (shift.start_time && shift.end_time) return { start: shift.start_time, end: shift.end_time };
  if (typeHours && typeStart) return { start: typeStart, end: addHours(typeStart, typeHours) };
  return defaultTimes(typeHours, shift.shift_period) ?? { start: "00:00", end: "01:00" };
}

/** End at or before start means the shift ends on the next day. */
export const endsNextDay = (r: TimeRange) => r.end <= r.start;

/** "07:00" + "19:00" → "07h – 19h"; empty string when a time is missing. */
export const timeRangeLabel = (start: string | null, end: string | null) =>
  start && end ? `${start.slice(0, 2)}h – ${end.slice(0, 2)}h` : "";
