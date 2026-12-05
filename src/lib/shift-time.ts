export type PeriodKey = "day" | "night" | "morning" | "afternoon" | "cinderella";
export type PeriodValue = PeriodKey | null;

/** Ordered as on a clock: used for buttons and same-day ordering. */
export const PERIODS: { key: PeriodKey; label: string; emoji: string; start: string; end: string }[] = [
  { key: "morning", label: "Manhã", emoji: "🌅", start: "07:00", end: "13:00" },
  { key: "day", label: "Diurno", emoji: "☀️", start: "07:00", end: "19:00" },
  { key: "afternoon", label: "Tarde", emoji: "🌇", start: "13:00", end: "19:00" },
  { key: "cinderella", label: "Cinderela", emoji: "👠", start: "19:00", end: "00:00" },
  { key: "night", label: "Noturno", emoji: "🌙", start: "19:00", end: "07:00" },
];
export const PERIOD_KEYS = ["morning", "day", "afternoon", "cinderella", "night"] as const;
export const isPeriod = (v: unknown): v is PeriodKey => PERIODS.some((p) => p.key === v);
export const periodEmoji = (v: string | null | undefined) => PERIODS.find((p) => p.key === v)?.emoji ?? "";
export const periodRank = (v: string | null | undefined) => {
  const i = PERIODS.findIndex((p) => p.key === v);
  return i < 0 ? PERIODS.length : i;
};
export const periodTimes = (v: PeriodValue): TimeRange | null => {
  const p = PERIODS.find((x) => x.key === v);
  return p ? { start: p.start, end: p.end } : null;
};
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
  // Partial periods carry their own fixed window; day/night keep the duration rules.
  if (shift.shift_period && shift.shift_period !== "day" && shift.shift_period !== "night") {
    const fixed = periodTimes(shift.shift_period);
    if (fixed) return fixed;
  }
  if (typeHours && typeStart) return { start: typeStart, end: addHours(typeStart, typeHours) };
  return defaultTimes(typeHours, shift.shift_period) ?? { start: "00:00", end: "01:00" };
}

/** End at or before start means the shift ends on the next day. */
export const endsNextDay = (r: TimeRange) => r.end <= r.start;

/** "07:00" + "19:00" → "07h – 19h"; empty string when a time is missing. */
export const timeRangeLabel = (start: string | null, end: string | null) =>
  start && end ? `${start.slice(0, 2)}h – ${end.slice(0, 2)}h` : "";
