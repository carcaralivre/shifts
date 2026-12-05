import { addDays, differenceInCalendarWeeks, format, parseISO, startOfWeek, startOfYear } from "date-fns";
import { resolveTimes, endsNextDay } from "./shift-time";
import type { Shift, ShiftType } from "./medical-data";

export const SNAP_MINUTES = 30;
export type ScheduleChange = { shift_date: string; start_time: string; end_time: string };

// Number of the Sunday-to-Saturday week inside its own year, so the agenda
// label matches the grid it shows (weeks start on Sunday here).
export function weekOfYear(weekStart: Date): number {
  const firstWeekStart = startOfWeek(startOfYear(weekStart), { weekStartsOn: 0 });
  return differenceInCalendarWeeks(weekStart, firstWeekStart, { weekStartsOn: 0 }) + 1;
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