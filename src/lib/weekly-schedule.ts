import { addDays, format, getWeek, parseISO } from "date-fns";
import { resolveTimes, endsNextDay } from "./shift-time";
import type { Shift, ShiftType } from "./medical-data";

export const SNAP_MINUTES = 30;
export type ScheduleChange = { shift_date: string; start_time: string; end_time: string };

// Number of the Sunday-to-Saturday week. A week belongs to the year that holds
// most of its days (its Wednesday), so numbering runs 52/53 -> 1 -> 2 across
// New Year without skipping or repeating a number.
export function weekOfYear(weekStart: Date): number {
  return getWeek(weekStart, { weekStartsOn: 0, firstWeekContainsDate: 4 });
}

export function shiftEventDates(shift: Shift, type: ShiftType | undefined) {
  const range = resolveTimes(shift, type?.hours, type?.start_time);
  const endDate = endsNextDay(range) ? format(addDays(parseISO(shift.shift_date), 1), "yyyy-MM-dd") : shift.shift_date;
  return { start: `${shift.shift_date}T${range.start}:00`, end: `${endDate}T${range.end}:00`, allDay: false };
}

// The calendar uses UTC as a wall-clock container: these are São Paulo hours,
// not browser-local instants. The iCal exporter assigns the real São Paulo TZID.
export function scheduleChange(start: Date, end: Date | null, allDay: boolean): ScheduleChange {
  if (!Number.isFinite(start.getTime())) throw new Error("Data inválida.");
  const date = start.toISOString().slice(0, 10);
  if (allDay) throw new Error("Todos os plantões precisam de horário.");
  const duration = end ? end.getTime() - start.getTime() : 0;
  if (!end || duration <= 0 || duration > 24 * 60 * 60 * 1000) {
    throw new Error("O plantão deve durar entre 30 minutos e 24 horas.");
  }
  return { shift_date: date, start_time: start.toISOString().slice(11, 16), end_time: end.toISOString().slice(11, 16) };
}