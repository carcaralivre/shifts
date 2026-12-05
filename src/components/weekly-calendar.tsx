import { periodEmoji } from "@/lib/shift-time";
import { useCalendarMid } from "@/hooks/use-calendar-mid";
import { useFillHeight } from "@/hooks/use-fill-height";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import ptBrLocale from "@fullcalendar/core/locales/pt-br";
import type { EventApi } from "@fullcalendar/core";
import { useEffect, useRef, useState } from "react";
import { Loader2, Check } from "lucide-react";
import type { DayMarkType, Hospital, Shift, ShiftType } from "@/lib/medical-data";
import { scheduleChange, shiftEventDates, SNAP_MINUTES, type ScheduleChange } from "@/lib/weekly-schedule";

type Props = {
  date: string;
  shifts: Shift[];
  hospitals: Hospital[];
  types: ShiftType[];
  colors: Record<string, string>;
  dayMarks: Record<string, DayMarkType>;
  onToggleMark: (date: string, marked: DayMarkType | null) => void;
  onEdit: (shift: Shift) => void;
  onNewDate: (date: string, time: string | null) => void;
  onSave: (shift: Shift, change: ScheduleChange) => Promise<void>;
  hideAmounts: boolean;
  formatAmount: (value: number) => string;
};

type TimeMark = { hour: number; minute: number };
type LabelArg = { date: TimeMark };
type EventArg = { start: TimeMark; end?: TimeMark };
type HeaderArg = { date: { marker: Date } };

function clock(mark: TimeMark) {
  const hours = String(mark.hour).padStart(2, "0");
  return mark.minute ? `${hours}h${String(mark.minute).padStart(2, "0")}` : `${hours}h`;
}

const hourLabel = (arg: LabelArg) => clock(arg.date);

const eventTime = (arg: EventArg) =>
  arg.end ? `${clock(arg.start)} – ${clock(arg.end)}` : clock(arg.start);

const dayHeader = (arg: HeaderArg) => {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(arg.date.marker);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    (parts.find((p) => p.type === type)?.value ?? "").replace(".", "");
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

export function WeeklyCalendar({ date, shifts, hospitals, types, colors, dayMarks, onToggleMark, onEdit, onNewDate, onSave, hideAmounts, formatAmount }: Props) {
  const calendar = useRef<FullCalendar>(null);
  const container = useFillHeight<HTMLDivElement>(24);
  useCalendarMid(container);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  function dayAtPoint(target: EventTarget, x: number, y: number) {
    if (!(target instanceof Element)) return null;
    const date = target.closest<HTMLElement>("[data-date]")?.dataset['date'];
    if (date) return date;
    const columns = container.current?.querySelectorAll<HTMLElement>(".fc-timegrid-col[data-date]");
    if (!columns) return null;
    for (const column of columns) {
      const rect = column.getBoundingClientRect();
      if (x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom) {
        return column.dataset['date'] ?? null;
      }
    }
    return null;
  }
  const markClasses = ({ date: day }: { date: Date }) => {
    const ds = day.toISOString().slice(0, 10);
    const mark = dayMarks[ds];
    return [...(mark ? [`weekly-day-${mark}`] : []), ...(hoveredDay === ds ? ["weekly-day-hover"] : [])];
  };
  useEffect(() => { calendar.current?.getApi().gotoDate(date); }, [date]);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(() => calendar.current?.getApi().updateSize());
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (status !== "Horário salvo.") return;
    const timer = window.setTimeout(() => setStatus(""), 3000);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function commit(info: { event: EventApi; revert: () => void }) {
    const shift = shifts.find((s) => s.id === info.event.id);
    if (!shift || !info.event.start || saving) { info.revert(); return; }
    setSaving(true);
    setError(false);
    setStatus("Salvando…");
    try {
      const change = scheduleChange(info.event.start, info.event.end, info.event.allDay);
      await onSave(shift, change);
      setStatus("Horário salvo.");
    } catch {
      info.revert();
      setError(true);
      setStatus("Não foi possível salvar. O horário anterior foi mantido.");
    } finally { setSaving(false); }
  }
  const events = shifts.map((shift) => {
    const hospital = hospitals.find((h) => h.id === shift.hospital_id);
    const type = types.find((t) => t.id === shift.shift_type_id);
    const dates = shiftEventDates(shift, type);
    return {
      id: shift.id,
      title: `${shift.is_pending ? "🚨 " : ""}${hospital?.name ?? "Hospital"} ${type?.name ?? "Plantão"}${shift.shift_period ? ` ${periodEmoji(shift.shift_period)}` : ""}`,
      ...dates,
      durationEditable: !dates.allDay,
      extendedProps: { amount: formatAmount(Number(shift.base_amount) + Number(shift.variable_amount)) },
      classNames: ["weekly-shift", shift.is_pending ? "weekly-pending" : (colors[hospital?.color ?? "emerald"] ?? "bg-hospital-emerald")],
    };
  });
  return (
    <div
      ref={container}
      className="weekly-calendar relative mt-4 flex min-w-0 flex-col rounded-xl border bg-surface p-3 sm:p-4"
      onMouseMove={(event) => setHoveredDay(dayAtPoint(event.target, event.clientX, event.clientY))}
      onMouseLeave={() => setHoveredDay(null)}
      onContextMenu={(event) => {
        const day = dayAtPoint(event.target, event.clientX, event.clientY);
        if (!day) return;
        event.preventDefault();
        onToggleMark(day, dayMarks[day] ?? null);
      }}
    >
      <div className="min-h-0 flex-1">
      <FullCalendar
        ref={calendar}
        plugins={[timeGridPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        initialDate={date}
        locale={ptBrLocale}
        timeZone="UTC"
        now={() => new Date(Date.now() - 3 * 60 * 60 * 1000)}
        nowIndicator
        headerToolbar={false}
        firstDay={0}
        height="100%"
        expandRows
        allDaySlot={false}
        slotDuration="00:30:00"
        snapDuration={`00:${SNAP_MINUTES}:00`}
        slotLabelInterval="01:00:00"
        slotLabelFormat={hourLabel}
        eventTimeFormat={eventTime}
        dayHeaderFormat={dayHeader}
        dayCellClassNames={markClasses}
        dayHeaderClassNames={markClasses}
        slotMinTime="00:00:00"
        slotMaxTime="24:00:00"
        scrollTime="00:00:00"
        scrollTimeReset={false}
        editable={!saving}
        eventResizableFromStart
        allDayMaintainDuration
        eventDragMinDistance={4}
        slotEventOverlap={false}
        eventMinHeight={32}
        events={events}
        eventAllow={(range, dragged) => {
          if (dragged && dragged.allDay !== range.allDay) return false;
          if (range.allDay) return true;
          const ms = range.end.getTime() - range.start.getTime();
          return ms >= SNAP_MINUTES * 60000 && ms <= 24 * 60 * 60000;
        }}
        eventContent={(arg) => (
          <div className="fc-event-main-frame">
            {arg.timeText && <div className="fc-event-time">{arg.timeText}</div>}
            <div className="fc-event-title">{arg.event.title}</div>
            <div aria-hidden={hideAmounts} className={`fc-event-time ${hideAmounts ? "select-none blur-[3px]" : ""}`}>{String(arg.event.extendedProps["amount"] ?? "")}</div>
          </div>
        )}
        eventClick={({ event }) => {
          if (saving) return;
          const shift = shifts.find((s) => s.id === event.id);
          if (shift) onEdit(shift);
        }}
        dateClick={(info) => {
          if (!saving) onNewDate(info.dateStr.slice(0, 10), info.allDay ? null : info.dateStr.slice(11, 16));
        }}
        eventDrop={(info) => { void commit(info); }}
        eventResize={(info) => { void commit(info); }}
        eventDidMount={({ event, el }) => {
          el.title = `${event.title}${event.start ? ` · ${event.start.toISOString().slice(0, 10)}` : ""}`;
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `Editar plantão ${event.title}`);
          el.tabIndex = 0;
          el.addEventListener("keydown", (key) => {
            if (key.key !== "Enter" && key.key !== " ") return;
            key.preventDefault();
            el.click();
          });
        }}
      />
      </div>
      <div className="pointer-events-none absolute bottom-0 right-4 flex h-4 items-center justify-end">
        {status && (
          <span role="status" aria-live="polite" className={`flex items-center gap-2 text-xs text-muted-foreground ${error ? "text-destructive" : ""}`}>
            {saving ? <Loader2 className="size-4 animate-spin" strokeWidth={1.5} /> : !error ? <Check className="size-4" strokeWidth={1.5} /> : null}
            {status}
          </span>
        )}
      </div>
    </div>
  );
}