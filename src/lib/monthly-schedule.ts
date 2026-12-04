type ScheduledShift = { start_time: string | null };

/** Sort occurrences by their saved start time, preserving ties. */
export function compareShiftStart(a: ScheduledShift, b: ScheduledShift): number {
  return (a.start_time ?? "00:00").localeCompare(b.start_time ?? "00:00");
}