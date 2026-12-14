import { useFillHeight } from "@/hooks/use-fill-height";
import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import { resolveTimes, endsNextDay, addHours, timeRangeLabel, PERIODS, periodEmoji, periodRank, type TimeRange } from "@/lib/shift-time";
import { useIsMobile } from "@/hooks/use-mobile";
import { useFinancialPreference } from "@/hooks/use-financial-preference";
import { useCalendarMid } from "@/hooks/use-calendar-mid";
import { createPortal } from "react-dom";
import { useAmountVisibility } from "@/hooks/use-amount-visibility";
import { weekOfYear, type ScheduleChange } from "@/lib/weekly-schedule";
import { compareShiftStart } from "@/lib/monthly-schedule";
import { variableAmount } from "@/lib/shift-amount";
import { nextDayMark } from "@/lib/day-marks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addMonths,
  addDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Banknote,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Settings,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import {
  ensureCalendarFeed,
  loadDayMarks,
  loadMedicalData,
  loadPaymentsReceived,
  loadRevenueGoals,
  saveRevenueGoal,
  removeRecord,
  archiveShiftType,
  archiveHospital,
  saveHospital,
  saveShift,
  updateShiftSchedule,
  saveShifts,
  saveShiftType,
  toggleDayMark,
  togglePaymentReceived,
  type DayMarkType,
  type Hospital,
  type Shift,
  type ShiftPeriod,
  type ShiftType,
} from "@/lib/medical-data";

const WeeklyCalendar = lazy(() => import("@/components/weekly-calendar").then((module) => ({ default: module.WeeklyCalendar })));

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Agenda e Recebimentos — Meus Plantões" },
      { name: "description", content: "Gerencie sua escala médica e acompanhe os recebimentos mensais." },
      { property: "og:title", content: "Agenda e Recebimentos — Meus Plantões" },
      { property: "og:description", content: "Calendário de plantões e painel financeiro pessoal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
const colors: Record<string, string> = {
  emerald: "bg-hospital-emerald",
  sage: "bg-hospital-sage",
  olive: "bg-hospital-olive",
  teal: "bg-hospital-teal",
  blue: "bg-hospital-blue",
  gray: "bg-hospital-gray",
  gold: "bg-hospital-gold",
  cocoa: "bg-hospital-cocoa",
  rose: "bg-hospital-rose",
  plum: "bg-hospital-plum",
};
const colorLabels: Record<string, string> = {
  emerald: "verde",
  sage: "sálvia",
  olive: "oliva",
  teal: "petróleo",
  blue: "azul",
  gray: "cinza",
  gold: "dourado",
  cocoa: "marrom",
  rose: "lilás",
  plum: "ameixa",
};
const brl = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
const brlWhole = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })
    .format(v)
    .replace(/\s/g, "");
const brlCompact = (v: number) => {
  if (Math.abs(v) < 10000) return brlWhole(v);
  const thousands = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(v / 1000);
  return `R$${thousands.replace(/,0$/, "")}K`;
};
function Amount({ hidden, children, blur = "blur-[6px]" }: { hidden: boolean; children: ReactNode; blur?: string }) {
  return (
    <span aria-hidden={hidden} className={hidden ? `select-none ${blur}` : ""}>
      {children}
    </span>
  );
}
const monthLabel = (d: Date) => format(d, "MMMM yyyy", { locale: ptBR });
const shiftHours = (name: string | undefined) => {
  const m = /(\d+)\s*h/i.exec(name ?? "");
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
};
const dayPeriodRank = (s: Shift) => periodRank(s.shift_period);
function compareShiftsByDay(a: Shift, b: Shift, types: ShiftType[]) {
  const ah = shiftHours(types.find((t) => t.id === a.shift_type_id)?.name);
  const bh = shiftHours(types.find((t) => t.id === b.shift_type_id)?.name);
  return (
    a.shift_date.localeCompare(b.shift_date) ||
    dayPeriodRank(a) - dayPeriodRank(b) ||
    ah - bh ||
    a.id.localeCompare(b.id)
  );
}
function errorMessage(cause: unknown) {
  if (cause instanceof Error) return cause.message;
  if (typeof cause === "object" && cause !== null && "message" in cause && typeof cause.message === "string") {
    if ("code" in cause && cause.code === "23505") return "Já existe um tipo com esse nome neste hospital.";
    return cause.message;
  }
  return "Não foi possível salvar o tipo de plantão.";
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return;
  } catch {
    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("readonly", "");
    input.className = "fixed left-0 top-0 opacity-0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("Não foi possível copiar o link. Tente novamente.");
  }
}

function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["medical-data"], queryFn: loadMedicalData });
  const hospitals = data?.hospitals ?? [];
  const shiftTypes = data?.shiftTypes ?? [];
  const shifts = data?.shifts ?? [];
  const [section, setSection] = useState<"agenda" | "settings">("agenda");
  const [scheduleMonth, setScheduleMonth] = useState(startOfMonth(new Date()));
  const [weekDate, setWeekDate] = useState(new Date());
  const [scheduleView, setScheduleView] = useState<"month" | "week">("month");
  const [mobilePanel, setMobilePanel] = useState<"agenda" | "financial">("agenda");
  const { financialOpen, toggleFinancialOpen } = useFinancialPreference();
  const [portalReady, setPortalReady] = useState(false);
  const [edgeGlow, setEdgeGlow] = useState(false);
  useEffect(() => {
    if (!edgeGlow) return;
    const t = window.setTimeout(() => setEdgeGlow(false), 250);
    return () => window.clearTimeout(t);
  }, [edgeGlow]);
  useEffect(() => setPortalReady(true), []);
  const { amountsHidden, toggleAmountsVisibility } = useAmountVisibility();
  const isMobile = useIsMobile();
  const weekStart = startOfWeek(weekDate, { weekStartsOn: 0 });
  useEffect(() => {
    if (isMobile && scheduleView === "week") {
      setScheduleView("month");
    }
  }, [isMobile, scheduleView]);
  function changeScheduleView(view: "month" | "week") {
    if (view === scheduleView) return;
    if (view === "week") setWeekDate(isSameMonth(scheduleMonth, new Date()) ? new Date() : scheduleMonth);
    else setScheduleMonth(startOfMonth(weekDate));
    setScheduleView(view);
  }
  const [paymentMonth, setPaymentMonth] = useState(startOfMonth(new Date()));
  const [finMode, setFinMode] = useState<"pay" | "gen">("pay");
  const mobileNext = mobilePanel === "agenda" ? "pay" : finMode === "pay" ? "gen" : "agenda";
  function cycleMobilePanel() {
    if (mobileNext === "pay") {
      setMobilePanel("financial");
      setFinMode("pay");
    } else if (mobileNext === "gen") {
      setFinMode("gen");
    } else {
      setMobilePanel("agenda");
    }
  }
  const [shiftOpen, setShiftOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [newShiftDate, setNewShiftDate] = useState<string | null>(null);
  const [newShiftTime, setNewShiftTime] = useState<string | null>(null);
  const [hospitalOpen, setHospitalOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);
  const [editingType, setEditingType] = useState<ShiftType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    table: "hospitals" | "shift_types" | "shifts";
    id: string;
    label: string;
  } | null>(null);
  const [feedStatus, setFeedStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");
  const refresh = () => qc.invalidateQueries({ queryKey: ["medical-data"] });
  async function saveWeeklySchedule(shift: Shift, change: ScheduleChange) {
    await qc.cancelQueries({ queryKey: ["medical-data"] });
    qc.setQueryData<Awaited<ReturnType<typeof loadMedicalData>>>(["medical-data"], (old) =>
      old ? { ...old, shifts: old.shifts.map((s) => s.id === shift.id ? { ...s, ...change } : s) } : old,
    );
    try {
      await updateShiftSchedule(shift.id, change);
    } catch (cause) {
      qc.setQueryData<Awaited<ReturnType<typeof loadMedicalData>>>(["medical-data"], (old) =>
        old ? { ...old, shifts: old.shifts.map((s) => s.id === shift.id ? shift : s) } : old,
      );
      throw cause;
    }
    await refresh();
  }
  const { data: goals = [] } = useQuery({ queryKey: ["revenue-goals"], queryFn: loadRevenueGoals });
  const defaultGoal = goals.find((g) => g.month === "default")?.amount ?? null;
  const monthKey = format(paymentMonth, "yyyy-MM");
  const monthGoal = goals.find((g) => g.month === monthKey)?.amount ?? null;
  async function setGoal(month: string, amount: number | null) {
    await saveRevenueGoal(month, amount);
    await qc.invalidateQueries({ queryKey: ["revenue-goals"] });
  }
  const [hiddenHospitals, setHiddenHospitals] = useState<string[]>([]);
  const monthly = shifts
    .filter((s) => isSameMonth(parseISO(s.shift_date), scheduleMonth) && !hiddenHospitals.includes(s.hospital_id))
    .sort((a, b) => compareShiftsByDay(a, b, shiftTypes));
  const receivables = shifts.filter((s) => {
    const h = hospitals.find((x) => x.id === s.hospital_id);
    return h && isSameMonth(addMonths(parseISO(s.shift_date), finMode === "gen" ? 0 : h.payment_delay), paymentMonth);
  });
  const receivableGroups = hospitals
    .map((h) => ({ hospital: h, items: receivables.filter((s) => s.hospital_id === h.id) }))
    .filter((g) => g.items.length)
    .sort((a, b) => (a.items[0]?.shift_date ?? "").localeCompare(b.items[0]?.shift_date ?? ""));
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const { data: dayMarks = {} } = useQuery({ queryKey: ["day-marks"], queryFn: loadDayMarks });
  const { data: paymentsReceived = [] } = useQuery({ queryKey: ["payments-received"], queryFn: loadPaymentsReceived });
  async function toggleReceived(hospitalId: string, month: string) {
    const key = `${hospitalId}:${month}`;
    const next = !paymentsReceived.includes(key);
    qc.setQueryData<string[]>(["payments-received"], (old) =>
      next ? [...(old ?? []), key] : (old ?? []).filter((k) => k !== key),
    );
    await togglePaymentReceived(hospitalId, month, next);
    await qc.invalidateQueries({ queryKey: ["payments-received"] });
  }
  async function toggleMark(ds: string, mark: DayMarkType | null) {
    const next = nextDayMark(mark);
    qc.setQueryData<Record<string, DayMarkType>>(["day-marks"], (old) => {
      const copy = { ...(old ?? {}) };
      if (next) copy[ds] = next;
      else delete copy[ds];
      return copy;
    });
    await toggleDayMark(ds, next);
    await qc.invalidateQueries({ queryKey: ["day-marks"] });
  }
  const total = receivables.reduce((sum, s) => sum + Number(s.base_amount) + Number(s.variable_amount), 0);
  async function logout() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/", replace: true });
  }
  async function copyFeed() {
    if (feedStatus === "copying") return;
    setFeedStatus("copying");
    try {
      const token = data?.feedToken ?? (await ensureCalendarFeed());
      const url = `https://plantao.cabservicosmedicos.com.br/api/public/calendar/${token}`;
      await copyText(url);
      if (!data?.feedToken) await refresh();
      setFeedStatus("copied");
      window.setTimeout(() => setFeedStatus("idle"), 3000);
    } catch {
      setFeedStatus("error");
    }
  }
  const newShiftButton = (
    <Button
      aria-label="Novo plantão"
      title="Novo plantão"
      className="size-11 shrink-0 p-0 md:size-9"
      onClick={() => {
        setEditingShift(null);
        setNewShiftDate(null);
        setNewShiftTime(null);
        setShiftOpen(true);
      }}
      disabled={!hospitals.length || !shiftTypes.length}
    >
      <Plus strokeWidth={1.5} />
    </Button>
  );
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar px-3 py-2 text-sidebar-foreground sm:px-6">
        <button type="button" className="flex items-center gap-3 text-left" onClick={() => setSection("agenda")}>
          <CalendarDays size={20} strokeWidth={1.5} />
          <span className="font-display text-xl font-semibold">Meus Plantões</span>
        </button>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            onClick={() => setSection(section === "settings" ? "agenda" : "settings")}
            className={
              section === "settings"
                ? "bg-sidebar-accent text-sidebar-foreground"
                : "text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
            }
          >
            <Settings strokeWidth={1.5} />
            <span className="hidden sm:inline">Configurações</span>
          </Button>
          <Button
            variant="ghost"
            onClick={logout}
            className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <LogOut strokeWidth={1.5} />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </div>
      </header>
      <div className="mx-auto max-w-[1200px]">
        <main className="min-w-0 p-3 sm:p-6">
          {section === "agenda" ? (
            <>
            <div className="mb-5 flex items-center justify-between gap-3 md:hidden">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold">
                  {mobilePanel === "agenda" ? "Agenda" : finMode === "pay" ? "Recebimentos" : "Geração"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mobilePanel === "agenda" ? "Sua escala mensal por hospital." : finMode === "pay" ? "Mês a mês." : "Produzido no mês."}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {mobilePanel === "agenda" ? newShiftButton : null}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11"
                  aria-label={
                    mobileNext === "pay"
                      ? "Ver recebimentos"
                      : mobileNext === "gen"
                        ? "Ver geração do mês"
                        : "Voltar para agenda"
                  }
                  onClick={cycleMobilePanel}
                >
                  {mobileNext === "pay" ? (
                    <Banknote strokeWidth={1.5} />
                  ) : mobileNext === "gen" ? (
                    <TrendingUp strokeWidth={1.5} />
                  ) : (
                    <CalendarDays strokeWidth={1.5} />
                  )}
                </Button>
              </div>
            </div>
            <div className={`grid gap-6 ${financialOpen ? "md:grid-cols-[1.35fr_0.85fr]" : "grid-cols-1"}`}>
              <section className={`min-w-0 ${mobilePanel === "financial" ? "hidden md:block" : ""}`}>
                <div className="mb-5 hidden min-h-14 items-center justify-between gap-3 md:flex">
                  <div className="min-w-0">
                    <h1 className="font-display text-2xl font-semibold">Agenda</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Sua escala {scheduleView === "week" ? "semanal" : "mensal"} por hospital.</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {!financialOpen && (
                      <Button
                        variant="outline"
                        className="size-11 shrink-0 p-0 md:size-9"
                        aria-label={amountsHidden ? "Mostrar valores" : "Ocultar valores"}
                        aria-pressed={!amountsHidden}
                        title={amountsHidden ? "Mostrar valores" : "Ocultar valores"}
                        onClick={toggleAmountsVisibility}
                      >
                        {amountsHidden ? <EyeOff strokeWidth={1.5} /> : <Eye strokeWidth={1.5} />}
                      </Button>
                    )}
                    {newShiftButton}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" className="h-11" onClick={() => { setWeekDate(new Date()); setScheduleMonth(startOfMonth(new Date())); }}>Hoje</Button>
                  <div className={scheduleView === "week" ? "min-w-[min(100%,400px)] flex-1" : "min-w-0 flex-1"}>
                    {scheduleView === "month" ? <MonthNav date={scheduleMonth} setDate={setScheduleMonth} /> : (
                      <div className="flex h-11 items-center justify-between rounded-lg border bg-surface px-2">
                        <Button variant="ghost" size="icon" className="shrink-0" aria-label="Semana anterior" onClick={() => setWeekDate(addDays(weekDate, -7))}><ChevronLeft strokeWidth={1.5} /></Button>
                        <span className="min-w-0 text-center font-display text-base font-semibold">Semana {weekOfYear(weekStart)} - {format(weekStart, "dd/MM")} a {format(addDays(weekStart, 6), "dd/MM/yyyy")}</span>
                        <Button variant="ghost" size="icon" className="shrink-0" aria-label="Próxima semana" onClick={() => setWeekDate(addDays(weekDate, 7))}><ChevronRight strokeWidth={1.5} /></Button>
                      </div>
                    )}
                  </div>
                  {hospitals.length > 1 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Filtrar hospitais"
                          className={`size-11 shrink-0 ${hiddenHospitals.length ? "border-primary text-primary" : ""}`}
                        >
                          <Filter strokeWidth={1.5} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-max min-w-0 max-w-[calc(100vw-24px)] data-[state=open]:animate-none data-[state=closed]:animate-none">
                        <DropdownMenuLabel>Hospitais</DropdownMenuLabel>
                        {hospitals.map((h) => (
                          <DropdownMenuCheckboxItem
                            key={h.id}
                            checked={!hiddenHospitals.includes(h.id)}
                            onSelect={(event) => event.preventDefault()}
                            onCheckedChange={(checked) => setHiddenHospitals((current) => checked ? current.filter((id) => id !== h.id) : current.includes(h.id) ? current : [...current, h.id])}
                            className="min-h-11 gap-2 [&_svg]:stroke-[1.5]"
                          >
                            <span className={`size-3 shrink-0 rounded-full ${colors[h.color]}`} />
                            <span className="break-words">{h.name}</span>
                          </DropdownMenuCheckboxItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  <div className="hidden h-11 items-center gap-1 rounded-lg border bg-surface p-1 md:flex" role="group" aria-label="Visão da agenda">
                    <Button variant={scheduleView === "month" ? "secondary" : "ghost"} size="sm" aria-pressed={scheduleView === "month"} onClick={() => changeScheduleView("month")}>Mês</Button>
                    <Button variant={scheduleView === "week" ? "secondary" : "ghost"} size="sm" aria-pressed={scheduleView === "week"} onClick={() => changeScheduleView("week")}>Semana</Button>
                  </div>
                </div>
                {scheduleView === "week" ? (
                  <ClientOnly fallback={<CalendarLoading />}>
                    <Suspense fallback={<CalendarLoading />}>
                      <WeeklyCalendar
                        date={format(weekDate, "yyyy-MM-dd")}
                        shifts={shifts.filter((s) => !hiddenHospitals.includes(s.hospital_id))}
                        hospitals={hospitals}
                        types={shiftTypes}
                        colors={colors}
                        dayMarks={dayMarks}
                        onToggleMark={(ds, marked) => { void toggleMark(ds, marked); }}
                        onEdit={(s) => { setEditingShift(s); setShiftOpen(true); }}
                        onNewDate={(date, time) => { setEditingShift(null); setNewShiftDate(date); setNewShiftTime(time); setShiftOpen(true); }}
                        onSave={saveWeeklySchedule}
                        hideAmounts={amountsHidden}
                        formatAmount={brlCompact}
                      />
                    </Suspense>
                  </ClientOnly>
                ) : <Calendar
                  month={scheduleMonth}
                  shifts={monthly}
                  hospitals={hospitals}
                  dayMarks={dayMarks}
                  hideAmounts={amountsHidden}
                  onEdit={(s) => {
                    setEditingShift(s);
                    setShiftOpen(true);
                  }}
                  onNewDay={(ds) => {
                    setEditingShift(null);
                    setNewShiftDate(ds);
                    setNewShiftTime(null);
                    setShiftOpen(true);
                  }}
                  onToggleMark={(ds, marked) => {
                    toggleMark(ds, marked);
                  }}
                />}
              </section>
              {portalReady && !financialOpen && createPortal(<button
                type="button"
                className="group fixed bottom-0 right-0 top-16 z-10 hidden w-11 cursor-pointer touch-manipulation md:block"
                aria-label="Mostrar painel financeiro"
                aria-expanded={false}
                title="Mostrar painel financeiro"
                onClick={toggleFinancialOpen}
              ><span className={`block h-full w-full bg-linear-to-l from-primary/30 via-primary/10 to-transparent ${edgeGlow ? "opacity-100" : "opacity-0"} transition-opacity duration-150 ease-out group-hover:opacity-100 group-active:opacity-100`} /></button>, document.body)}
              <aside className={`relative min-w-0 md:pl-6 ${mobilePanel === "agenda" ? "hidden" : "block"} ${financialOpen ? "md:block" : "md:hidden"}`} aria-label="Painel financeiro">
                <button
                  type="button"
                  onClick={() => {
                    setEdgeGlow(true);
                    toggleFinancialOpen();
                  }}
                  aria-label="Recolher painel financeiro"
                  title="Recolher painel financeiro"
                  className="group absolute inset-y-0 -left-5.5 z-10 hidden w-11 cursor-pointer touch-manipulation md:block"
                >
                  <span className="mx-auto block h-full w-px bg-border transition-colors duration-100 ease-out group-hover:bg-primary group-active:bg-primary" />
                </button>
                <div className="mb-5 hidden min-h-14 items-center justify-between gap-3 md:flex">
                  <div className="min-w-0">
                    <h2 className="hidden font-display text-2xl font-semibold md:block">
                      {finMode === "pay" ? "Recebimentos" : "Geração"}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {finMode === "pay" ? "Mês a mês." : "Produzido no mês."}
                    </p>
                  </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11 sm:min-h-9"
                        aria-label={finMode === "pay" ? "Ver geração do mês" : "Ver recebimentos do mês"}
                        title={finMode === "pay" ? "Ver geração do mês" : "Ver recebimentos do mês"}
                        onClick={() => setFinMode((m) => (m === "pay" ? "gen" : "pay"))}
                      >
                        <ArrowLeftRight strokeWidth={1.5} />
                      </Button>
                    </div>
                </div>
                <MonthNav date={paymentMonth} setDate={setPaymentMonth} minDate={new Date(2026, 8, 1)} />
                <div className="mt-4 rounded-xl bg-sidebar p-5 text-sidebar-foreground">
                  <p className="text-sm text-sidebar-muted">{finMode === "pay" ? "Total previsto" : "Total gerado"}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-3xl font-semibold"><Amount hidden={amountsHidden}>{brl(total)}</Amount></p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 shrink-0 text-sidebar-muted hover:bg-transparent hover:text-sidebar-foreground sm:size-8"
                      aria-label={amountsHidden ? "Mostrar valores" : "Ocultar valores"}
                      aria-pressed={!amountsHidden}
                      title={amountsHidden ? "Mostrar valores" : "Ocultar valores"}
                      onClick={toggleAmountsVisibility}
                    >
                      {amountsHidden ? <EyeOff strokeWidth={1.5} /> : <Eye strokeWidth={1.5} />}
                    </Button>
                  </div>
                  <p className="mt-3 text-xs text-sidebar-muted">
                    {finMode === "pay" ? "Pagamento em" : "Plantões de"} {monthLabel(paymentMonth)}
                  </p>
                  <GoalLine
                    key={monthKey}
                    total={total}
                    hidden={amountsHidden}
                    goal={monthGoal ?? defaultGoal}
                    custom={monthGoal !== null}
                    onSave={(v) => setGoal(monthKey, v)}
                  />
                </div>
                <div className="mt-6 space-y-3">
                  {receivableGroups.map(({ hospital, items }) => (
                    <PaymentGroup
                      key={hospital.id}
                      hospital={hospital}
                      items={items}
                      open={openGroups.includes(hospital.id)}
                      onToggle={() =>
                        setOpenGroups((c) =>
                          c.includes(hospital.id) ? c.filter((id) => id !== hospital.id) : [...c, hospital.id],
                        )
                      }
                      showReceived={finMode === "pay"}
                      hideAmounts={amountsHidden}
                      received={paymentsReceived.includes(`${hospital.id}:${monthKey}`)}
                      onToggleReceived={() => toggleReceived(hospital.id, monthKey)}
                    />
                  ))}
                  {!receivableGroups.length && (
                    <Empty text={finMode === "pay" ? "Nenhum recebimento previsto." : "Nenhum plantão neste mês."} />
                  )}
                </div>
              </aside>
            </div>
            </>
          ) : (
            <SettingsView
              hospitals={hospitals}
              types={shiftTypes}
              shifts={shifts}
              onHospital={(h) => {
                setEditingHospital(h);
                setHospitalOpen(true);
              }}
              onType={(t) => {
                setEditingType(t);
                setTypeOpen(true);
              }}
              onDelete={(x) => setDeleteTarget(x)}
              onEditShift={(s) => {
                setEditingShift(s);
                setShiftOpen(true);
              }}
              onFeed={copyFeed}
              feedStatus={feedStatus}
              defaultGoal={defaultGoal}
              onGoal={(v) => setGoal("default", v)}
            />
          )}
        </main>
      </div>
      <ShiftDialog
        open={shiftOpen}
        onOpenChange={setShiftOpen}
        shift={editingShift}
        initialDate={newShiftDate ?? undefined}
        initialStartTime={newShiftTime}
        hospitals={hospitals}
        types={shiftTypes}
        onSaved={refresh}
        onDelete={() => {
          if (editingShift) {
            setShiftOpen(false);
            setDeleteTarget({ table: "shifts", id: editingShift.id, label: "este plantão" });
          }
        }}
      />
      <HospitalDialog open={hospitalOpen} onOpenChange={setHospitalOpen} hospital={editingHospital} onSaved={refresh} />
      <TypeDialog
        open={typeOpen}
        onOpenChange={setTypeOpen}
        value={editingType}
        hospitals={hospitals}
        onSaved={refresh}
      />
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-xl p-4 sm:w-full sm:p-6">
          <DialogHeader>
            <DialogTitle>Confirmar exclusão</DialogTitle>
            <DialogDescription>
              {deleteTarget?.table === "hospitals"
                ? `Deseja excluir o hospital ${deleteTarget.label}? Ele e seus tipos deixam de aparecer para novos plantões, mas os plantões já lançados continuam no calendário, na lista e nos cálculos.`
                : deleteTarget?.table === "shift_types"
                ? `Deseja excluir o tipo ${deleteTarget.label}? Ele deixa de aparecer para novos plantões, mas os plantões já lançados continuam no calendário, na lista e nos cálculos.`
                : `Deseja excluir ${deleteTarget?.label}? Esta ação não pode ser desfeita.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (deleteTarget) {
                  if (deleteTarget.table === "shift_types") await archiveShiftType(deleteTarget.id);
                  else if (deleteTarget.table === "hospitals") await archiveHospital(deleteTarget.id);
                  else await removeRecord(deleteTarget.table, deleteTarget.id);
                  setDeleteTarget(null);
                  await refresh();
                }
              }}
            >
              <Trash2 strokeWidth={1.5} />
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function MonthNav({ date, setDate, minDate }: { date: Date; setDate: (d: Date) => void; minDate?: Date | undefined }) {
  const canGoBack = !minDate || date > minDate;
  return (
    <div className="flex h-11 min-w-0 items-center justify-between rounded-lg border bg-surface sm:px-2">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 sm:size-9"
        aria-label="Mês anterior"
        disabled={!canGoBack}
        onClick={() => setDate(subMonths(date, 1))}
      >
        <ChevronLeft strokeWidth={1.5} />
      </Button>
      <span className="whitespace-nowrap font-display text-sm font-semibold capitalize sm:text-base">{monthLabel(date)}</span>
      <Button variant="ghost" size="icon" className="size-11 shrink-0 sm:size-9" aria-label="Próximo mês" onClick={() => setDate(addMonths(date, 1))}>
        <ChevronRight strokeWidth={1.5} />
      </Button>
    </div>
  );
}
const monthRows: Record<number, string> = {
  4: "md:grid-rows-[auto_repeat(4,auto)]",
  5: "md:grid-rows-[auto_repeat(5,auto)]",
  6: "md:grid-rows-[auto_repeat(6,auto)]",
};
function CalendarLoading() {
  const fill = useFillHeight<HTMLDivElement>(24);
  return (
    <div
      ref={fill}
      role="status"
      aria-label="Carregando agenda semanal"
      className="mt-4 animate-pulse rounded-xl border bg-surface-raised p-3 sm:p-4"
    />
  );
}
function Calendar({
  month,
  shifts,
  hospitals,
  dayMarks,
  hideAmounts = false,
  onEdit,
  onNewDay,
  onToggleMark,
}: {
  month: Date;
  shifts: Shift[];
  hospitals: Hospital[];
  dayMarks: Record<string, DayMarkType>;
  hideAmounts?: boolean;
  onEdit: (s: Shift) => void;
  onNewDay: (ds: string) => void;
  onToggleMark: (ds: string, marked: DayMarkType | null) => void;
}) {
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const blanks = getDay(days[0] ?? month);
  const rowCount = Math.ceil((blanks + days.length) / 7);
  const fill = useFillHeight<HTMLDivElement>(24);
  useCalendarMid(fill);
  const gridRef = useRef<HTMLDivElement>(null);
  const today = format(new Date(), "yyyy-MM-dd");
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [compactDays, setCompactDays] = useState<Record<string, 2 | 3>>({});
  const reportFit = useCallback((id: string, level: number | null) => {
    setLevels((prev) => {
      if ((prev[id] ?? null) === level) return prev;
      const next = { ...prev };
      if (level === null) delete next[id];
      else next[id] = level;
      return next;
    });
  }, []);
  const labelLevel = Math.max(0, ...Object.values(levels));
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const header = grid.querySelector<HTMLElement>("[data-month-header]");
    const check = () => {
      const cells = Array.from(grid.querySelectorAll<HTMLElement>("[data-month-day]"));
      const next: Record<string, 2 | 3> = {};
      if (window.matchMedia("(min-width: 768px)").matches && grid.clientHeight) {
        cells.forEach((cell) => {
          const ds = cell.dataset["monthDay"];
          const probe = cell.querySelector<HTMLElement>("[data-vertical-probe]");
          const required = probe ? probe.offsetTop + probe.offsetHeight : 0;
          if (!ds || required <= cell.clientHeight + 1) return;
          // Side by side on one line: keep the period emoji only when every name+emoji fits the day's width.
          const labels = Array.from(cell.querySelectorAll<HTMLElement>("[data-vertical-probe] [data-short-probe]"));
          const needed = labels.reduce((sum, el) => sum + ((el.scrollWidth - 8) * 8) / 9, 0) + Math.max(0, labels.length - 1) * 4;
          next[ds] = needed <= cell.clientWidth - 16 ? 2 : 3;
        });
      }
      setCompactDays((prev) => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(next);
        return prevKeys.length === nextKeys.length && nextKeys.every((ds) => prev[ds] === next[ds]) ? prev : next;
      });
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(grid);
    if (header) observer.observe(header);
    grid.querySelectorAll<HTMLElement>("[data-month-day]").forEach((cell) => observer.observe(cell));
    grid.querySelectorAll("[data-vertical-probe]").forEach((probe) => observer.observe(probe));
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [blanks, rowCount, shifts, hospitals, labelLevel, hideAmounts]);
  return (
    <div ref={fill} className={`mt-4 flex flex-col rounded-xl border bg-surface p-3 sm:p-4 ${rowCount > 5 ? "md:min-h-[29rem]" : "md:min-h-[26rem]"}`}>
      <div ref={gridRef} className={`grid min-h-0 flex-1 grid-cols-7 items-stretch ${monthRows[rowCount] ?? ""}`}>
        {["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"].map((d) => (
          <span key={d} data-month-header={d === "DOM" ? "" : undefined} className="py-2 text-center text-[11px] font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {Array.from({ length: blanks }).map((_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((day) => {
          const ds = format(day, "yyyy-MM-dd");
          const dayShifts = shifts.filter((s) => s.shift_date === ds).sort(compareShiftStart);
          const mark = dayMarks[ds] ?? null;
          const compactLevel = compactDays[ds];
          const verticalCompact = compactLevel !== undefined;
          return (
            <div
              key={ds}
              data-month-day={ds}
              onClick={() => onNewDay(ds)}
              onContextMenu={(event) => {
                event.preventDefault();
                onToggleMark(ds, mark);
              }}
              role="button"
              aria-label={`Adicionar plantão em ${ds}`}
              title={
                mark === "gray"
                  ? "Marcado em cinza · botão direito deixa avermelhado"
                  : mark === "red"
                    ? "Marcado para atenção · botão direito remove a marcação"
                    : "Botão direito marca o dia para atenção"
              }
              className={`relative min-h-16 min-w-0 overflow-hidden border-t p-1 transition-colors duration-100 sm:min-h-20 sm:p-2 md:min-h-0 ${mark === "gray" ? "bg-foreground/10 hover:bg-foreground/15" : mark === "red" ? "bg-destructive/20 hover:bg-destructive/25" : "hover:bg-surface-raised"}`}
            >
              <span
                className={`font-mono text-xs ${ds === today ? "inline-flex size-5 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground" : ""}`}
              >
                {format(day, "d")}
              </span>
              <div className={verticalCompact ? "mt-2 flex gap-1" : "mt-1 space-y-1"}>
                {dayShifts.map((s) => {
                  const h = hospitals.find((x) => x.id === s.hospital_id);
                  const total = Number(s.base_amount) + Number(s.variable_amount);
                  const period = periodEmoji(s.shift_period);
                  const amountText = brlCompact(total);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      title={`${s.is_pending ? "🚨 Pendente · " : ""}${h?.name ?? "Hospital"}${period ? ` ${period}` : ""}${hideAmounts ? "" : ` · ${brl(total)}`}`}
                      aria-label={`Editar plantão ${h?.name ?? "Hospital"} em ${ds}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(s);
                      }}
                      className={`${verticalCompact ? "min-w-0 grow" : "w-full"} cursor-pointer rounded text-foreground transition-opacity duration-100 hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${s.is_pending ? "bg-destructive text-destructive-foreground" : colors[h?.color ?? "emerald"]}`}
                    >
                      <MonthShiftLabel level={compactLevel ?? labelLevel} dense={verticalCompact} name={h?.name ?? "Hospital"} emoji={period} amountText={amountText} amount={<Amount hidden={hideAmounts} blur="blur-[3px]">{amountText}</Amount>} />
                    </button>
                  );
                })}
              </div>
              <div aria-hidden="true" data-vertical-probe className="pointer-events-none invisible absolute left-1 right-1 top-1 sm:left-2 sm:right-2 sm:top-2">
                <span className={`font-mono text-xs ${ds === today ? "inline-flex size-5 items-center justify-center rounded-full" : ""}`}>{format(day, "d")}</span>
                <div className="mt-1 space-y-1 pb-1 sm:pb-2">
                  {dayShifts.map((s) => {
                    const h = hospitals.find((x) => x.id === s.hospital_id);
                    const total = Number(s.base_amount) + Number(s.variable_amount);
                    const amountText = brlCompact(total);
                    return (
                      <div key={s.id}>
                        <MonthShiftLabel level={labelLevel} onFit={reportFit} name={h?.name ?? "Hospital"} emoji={periodEmoji(s.shift_period)} amountText={amountText} amount={<Amount hidden={hideAmounts} blur="blur-[3px]">{amountText}</Amount>} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function PaymentGroup({
  hospital,
  items,
  open,
  onToggle,
  showReceived = false,
  received = false,
  onToggleReceived,
  hideAmounts = false,
}: {
  hospital: Hospital;
  items: Shift[];
  open: boolean;
  onToggle: () => void;
  showReceived?: boolean;
  received?: boolean;
  onToggleReceived?: () => void;
  hideAmounts?: boolean;
}) {
  const sum = items.reduce((acc, s) => acc + Number(s.base_amount) + Number(s.variable_amount), 0);
  return (
    <section className="rounded-xl border bg-surface">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
        >
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`}
            strokeWidth={1.5}
          />
          <span className={`size-3 shrink-0 rounded-full ${colors[hospital.color]}`} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{hospital.name}</span>
          <span className="shrink-0 font-mono text-sm font-semibold"><Amount hidden={hideAmounts}>{brl(sum)}</Amount></span>
        </button>
        {showReceived && (
          <button
            type="button"
            aria-pressed={received}
            aria-label={received ? `Recebimento de ${hospital.name} marcado como recebido` : `Marcar recebimento de ${hospital.name} como recebido`}
            title={received ? "Recebido" : "Marcar como recebido"}
            onClick={onToggleReceived}
            className={`mr-3 flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
              received
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground/60 hover:border-muted-foreground/50 hover:text-muted-foreground"
            }`}
          >
            <Check className="size-4" strokeWidth={1.5} />
          </button>
        )}
      </div>
      {open && (
        <div className="px-4 pb-2">
          {items.map((s) => (
            <PaymentRow key={s.id} shift={s} hospital={hospital} showHospital={false} hideAmounts={hideAmounts} />
          ))}
          <p className="border-t py-2 text-right text-xs text-muted-foreground">
            {items.length === 1 ? "1 plantão" : `${items.length} plantões`} ·{" "}
            <span className="font-mono"><Amount hidden={hideAmounts}>{brl(sum)}</Amount></span>
          </p>
        </div>
      )}
    </section>
  );
}

function PaymentRow({
  shift,
  hospital,
  showHospital = true,
  hideAmounts = false,
}: {
  shift: Shift;
  hospital: Hospital | undefined;
  showHospital?: boolean;
  hideAmounts?: boolean;
}) {
  const period = periodEmoji(shift.shift_period);
  const dateText = `Plantão em ${format(parseISO(shift.shift_date), "dd/MM/yyyy")}`;
  const label = showHospital ? (hospital?.name ?? "Hospital") : dateText;
  return (
    <article className="border-b py-3">
      <div className="flex justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            {shift.is_pending && <>🚨 </>}
            {label}
            {period && <> {period}</>}
          </p>
          {showHospital && <p className="mt-1 text-xs text-muted-foreground">{dateText}</p>}
        </div>
        <p className="font-mono text-sm font-medium">
          <Amount hidden={hideAmounts}>{brl(Number(shift.base_amount) + Number(shift.variable_amount))}</Amount>
        </p>
      </div>
      <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span>Fixo <Amount hidden={hideAmounts}>{brl(Number(shift.base_amount))}</Amount></span>
        <span>Variável <Amount hidden={hideAmounts}>{brl(Number(shift.variable_amount))}</Amount></span>
      </div>
    </article>
  );
}
function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{text}</div>;
}
function SettingsView({
  hospitals,
  types,
  shifts,
  onHospital,
  onType,
  onDelete,
  onEditShift,
  onFeed,
  feedStatus,
  defaultGoal,
  onGoal,
}: {
  hospitals: Hospital[];
  types: ShiftType[];
  shifts: Shift[];
  onHospital: (v: Hospital | null) => void;
  onType: (v: ShiftType | null) => void;
  onDelete: (v: { table: "hospitals" | "shift_types"; id: string; label: string }) => void;
  onEditShift: (s: Shift) => void;
  onFeed: () => void;
  feedStatus: "idle" | "copying" | "copied" | "error";
  defaultGoal: number | null;
  onGoal: (v: number | null) => Promise<void>;
}) {
  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold">Configurações</h1>
        <p className="mt-1 text-sm text-muted-foreground">Hospitais, valores e sincronização.</p>
      </div>
      <Tabs defaultValue="hospitals">
        <TabsList className="grid h-auto w-full grid-cols-4 gap-1 md:grid-cols-5" aria-label="Seções das configurações">
          <TabsTrigger value="hospitals" className="min-h-11 truncate px-1 text-xs max-[360px]:px-0 max-[360px]:text-[11px] sm:min-h-9 sm:px-3 sm:text-sm">
            Hospitais
          </TabsTrigger>
          <TabsTrigger value="types" className="min-h-11 truncate px-1 text-xs max-[360px]:px-0 max-[360px]:text-[11px] sm:min-h-9 sm:px-3 sm:text-sm">
            Tipos
          </TabsTrigger>
          <TabsTrigger value="shifts" className="hidden min-h-11 truncate px-1 text-xs max-[360px]:px-0 max-[360px]:text-[11px] sm:min-h-9 sm:px-3 sm:text-sm md:inline-flex">
            Plantões
          </TabsTrigger>
          <TabsTrigger value="account" className="min-h-11 truncate px-1 text-xs max-[360px]:px-0 max-[360px]:text-[11px] sm:min-h-9 sm:px-3 sm:text-sm">
            Conta
          </TabsTrigger>
          <TabsTrigger value="password" className="min-h-11 truncate px-1 text-xs max-[360px]:px-0 max-[360px]:text-[11px] sm:min-h-9 sm:px-3 sm:text-sm">
            Senha
          </TabsTrigger>
        </TabsList>
        <TabsContent value="hospitals" className="mt-6">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Hospitais</h2>
              <Button variant="outline" onClick={() => onHospital(null)}>
                <Plus strokeWidth={1.5} />
                Adicionar
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {hospitals.filter((h) => !h.archived).map((h) => (
                <article key={h.id} className="rounded-xl border bg-surface p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className={`size-3 rounded-full ${colors[h.color]}`} />
                      <div>
                        <p className="text-sm font-medium">{h.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Dia {h.payment_day} · M+{h.payment_delay}
                        </p>
                      </div>
                    </div>
                    <div className="flex">
                      <Button variant="ghost" size="icon" aria-label="Editar hospital" onClick={() => onHospital(h)}>
                        <Pencil strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Excluir hospital"
                        onClick={() => onDelete({ table: "hospitals", id: h.id, label: h.name })}
                      >
                        <Trash2 strokeWidth={1.5} />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
              {!hospitals.some((h) => !h.archived) && <Empty text="Cadastre seu primeiro hospital." />}
            </div>
          </section>
        </TabsContent>
        <TabsContent value="types" className="mt-6">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Tipos de plantão</h2>
              <Button variant="outline" onClick={() => onType(null)} disabled={!hospitals.length}>
                <Plus strokeWidth={1.5} />
                Adicionar
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {types.filter((t) => !t.archived).map((t) => (
                <article key={t.id} className="rounded-xl border bg-surface p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium">{t.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {hospitals.find((h) => h.id === t.hospital_id)?.name ?? "Hospital não definido"}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {brl(Number(t.base_amount))}
                      </p>
                    </div>
                    <div className="flex">
                      <Button variant="ghost" size="icon" aria-label="Editar tipo" onClick={() => onType(t)}>
                        <Pencil strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Excluir tipo"
                        onClick={() => onDelete({ table: "shift_types", id: t.id, label: t.name })}
                      >
                        <Trash2 strokeWidth={1.5} />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </TabsContent>
        <TabsContent value="shifts" className="mt-6">
          <ShiftsTableSection shifts={shifts} hospitals={hospitals} types={types} onEdit={onEditShift} />
        </TabsContent>
        <TabsContent value="account" className="mt-6">
          <DefaultGoalSection key={defaultGoal ?? "none"} value={defaultGoal} onSave={onGoal} />
          <section className="mb-8">
            <h2 className="font-display text-lg font-semibold">Calendário externo</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Copie seu link privado para assinar no Google Agenda ou Apple Calendar.
            </p>
            <Button className="mt-4" variant="outline" onClick={onFeed} disabled={feedStatus === "copying"}>
              {feedStatus === "copying" ? (
                <Loader2 className="animate-spin" strokeWidth={1.5} />
              ) : feedStatus === "copied" ? (
                <Check strokeWidth={1.5} />
              ) : (
                <Copy strokeWidth={1.5} />
              )}{" "}
              {feedStatus === "copying"
                ? "Gerando link..."
                : feedStatus === "copied"
                  ? "Link copiado"
                  : "Copiar link privado"}
            </Button>
            <p
              aria-live="polite"
              className={`mt-2 text-sm ${feedStatus === "error" ? "text-destructive" : "text-muted-foreground"}`}
            >
              {feedStatus === "copied"
                ? "Pronto. O link foi copiado para a área de transferência."
                : feedStatus === "error"
                  ? "Não foi possível copiar. Verifique a permissão do navegador e tente novamente."
                  : ""}
            </p>
          </section>
        </TabsContent>
        <TabsContent value="password" className="mt-6">
          <PasswordSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}
function ShiftDialog({
  open,
  onOpenChange,
  shift,
  initialDate,
  initialStartTime,
  hospitals,
  types,
  onSaved,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  shift: Shift | null;
  initialDate?: string | undefined;
  initialStartTime: string | null;
  hospitals: Hospital[];
  types: ShiftType[];
  onSaved: () => Promise<unknown>;
  onDelete?: () => void;
}) {
  const initialHospital = shift?.hospital_id ?? hospitals.find((h) => !h.archived)?.id ?? "";
  const [hospitalId, setHospitalId] = useState(initialHospital);
  const availableTypes = types.filter(
    (t) => shift?.shift_type_id === t.id || (!t.archived && t.hospital_id === hospitalId),
  );
  const [typeId, setTypeId] = useState(shift?.shift_type_id ?? availableTypes[0]?.id ?? "");
  const [dates, setDates] = useState([shift?.shift_date ?? format(new Date(), "yyyy-MM-dd")]);
  const [shiftPeriod, setShiftPeriod] = useState<ShiftPeriod | null>(shift?.shift_period ?? null);
  const [pending, setPending] = useState(shift?.is_pending ?? false);
  const [customTimes, setCustomTimes] = useState<TimeRange | null>(
    shift?.start_time && shift.end_time ? { start: shift.start_time, end: shift.end_time } : null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setCustomTimes(shift?.start_time && shift.end_time ? { start: shift.start_time, end: shift.end_time } : null);
    const nextHospital = shift?.hospital_id ?? hospitals.find((h) => !h.archived)?.id ?? "";
    const nextTypes = types.filter(
      (t) => shift?.shift_type_id === t.id || (!t.archived && t.hospital_id === nextHospital),
    );
    if (!shift && initialStartTime) {
      setCustomTimes({ start: initialStartTime, end: addHours(initialStartTime, nextTypes[0]?.hours ?? 1) });
    }
    setHospitalId(nextHospital);
    setTypeId(shift?.shift_type_id ?? nextTypes[0]?.id ?? "");
    setDates([shift?.shift_date ?? initialDate ?? format(new Date(), "yyyy-MM-dd")]);
    setShiftPeriod(shift?.shift_period ?? null);
    setPending(shift?.is_pending ?? false);
    setSaving(false);
    setError("");
  }, [open, shift, initialDate, initialStartTime, hospitals, types]);
  function chooseHospital(id: string) {
    setHospitalId(id);
    setTypeId(types.find((t) => !t.archived && t.hospital_id === id)?.id ?? "");
  }
  function updateDate(index: number, value: string) {
    setDates((current) => current.map((date, i) => (i === index ? value : date)));
    setError("");
  }
  const selectedType = types.find((t) => t.id === typeId);
  const presetTimes = resolveTimes({ start_time: null, end_time: null, shift_period: shiftPeriod }, selectedType?.hours, selectedType?.start_time);
  const shownTimes = customTimes ?? presetTimes;
  function changeTime(key: "start" | "end", value: string) {
    const base = shownTimes ?? { start: "07:00", end: "19:00" };
    const next = { ...base, [key]: value };
    setCustomTimes(presetTimes && next.start === presetTimes.start && next.end === presetTimes.end ? null : next);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !selectedType) return;
    if (dates.some((date) => !date)) {
      setError("Preencha todas as datas.");
      return;
    }
    if (new Set(dates).size !== dates.length) {
      setError("Não repita a mesma data.");
      return;
    }
    if (!shiftPeriod) {
      setError("Escolha o período do plantão.");
      return;
    }
    if (!shownTimes.start || !shownTimes.end) {
      setError("Preencha o início e o fim do plantão.");
      return;
    }
    const f = new FormData(e.currentTarget);
    const shared = {
      hospital_id: hospitalId,
      shift_type_id: typeId,
      base_amount: Number(f.get("base") || selectedType.base_amount || 0),
      variable_amount: variableAmount(f.get("variable")),
      notes: String(f.get("notes") || "") || null,
      shift_period: shiftPeriod as ShiftPeriod,
      start_time: shownTimes.start,
      end_time: shownTimes.end,
      is_pending: pending,
    };
    setSaving(true);
    setError("");
    try {
      if (shift) await saveShift({ ...shared, shift_date: dates[0] ?? shift.shift_date, id: shift.id });
      else await saveShifts(dates.map((shiftDate) => ({ ...shared, shift_date: shiftDate })));
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(errorMessage(cause));
      setSaving(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl p-4 sm:w-full sm:p-6">
        <DialogHeader>
          <DialogTitle>{shift ? "Editar plantão" : "Novo plantão"}</DialogTitle>
          <DialogDescription>Informe a escala e os valores deste plantão.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>{dates.length === 1 ? "Data" : "Datas"}</Label>
            {dates.map((date, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Data ${index + 1}`}
                  type="date"
                  value={date}
                  onChange={(event) => updateDate(index, event.target.value)}
                  disabled={saving}
                  required
                />
                {!shift && index === 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Adicionar outra data"
                    onClick={() => setDates((current) => [...current, ""])}
                    disabled={saving}
                  >
                    <Plus strokeWidth={1.5} />
                  </Button>
                )}
                {!shift && index > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover data ${index + 1}`}
                    onClick={() => setDates((current) => current.filter((_, i) => i !== index))}
                    disabled={saving}
                  >
                    <Trash2 strokeWidth={1.5} />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label>Hospital</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Hospital">
              {hospitals.filter((h) => !h.archived || h.id === shift?.hospital_id).map((h) => {
                const selected = h.id === hospitalId;
                return (
                  <Button
                    key={h.id}
                    type="button"
                    variant="outline"
                    aria-pressed={selected}
                    onClick={() => chooseHospital(h.id)}
                    disabled={saving}
                    className={`min-h-11 h-auto justify-start whitespace-normal px-3 py-2 text-left ${selected ? "border-foreground bg-surface-raised text-foreground" : ""}`}
                  >
                    <span className={`size-3 shrink-0 rounded-full ${colors[h.color]}`} />
                    <span className="min-w-0 flex-1">{h.name}</span>
                    {selected && <Check className="shrink-0" strokeWidth={1.5} />}
                  </Button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Tipo de plantão</Label>
            {availableTypes.length ? (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de plantão">
                {availableTypes.map((t) => {
                  const selected = t.id === typeId;
                  return (
                    <Button
                      key={t.id}
                      type="button"
                      variant="outline"
                      aria-pressed={selected}
                      onClick={() => setTypeId(t.id)}
                      disabled={saving}
                      className={`min-h-11 h-auto justify-start whitespace-normal px-3 py-2 text-left ${selected ? "border-foreground bg-surface-raised text-foreground" : ""}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block">{t.name}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {brl(Number(t.base_amount))}
                        </span>
                      </span>
                      {selected && <Check className="shrink-0" strokeWidth={1.5} />}
                    </Button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                Cadastre um tipo para este hospital.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label>
              Situação <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Button
              type="button"
              variant="outline"
              aria-pressed={pending}
              onClick={() => setPending((v) => !v)}
              disabled={saving}
              className={`w-full ${pending ? "border-destructive bg-destructive/10 text-destructive" : ""}`}
            >
              <span aria-hidden="true">🚨</span>Pendente
            </Button>
          </div>
          <div className="space-y-2">
            <Label>
              Período
            </Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Período do plantão">
              {PERIODS.map((p) => (
                <Button
                  key={p.key}
                  type="button"
                  variant="outline"
                  aria-pressed={shiftPeriod === p.key}
                  onClick={() => {
                    setShiftPeriod(p.key);
                    setCustomTimes(null);
                  }}
                  disabled={saving}
                  className={shiftPeriod === p.key ? "border-foreground bg-surface-raised text-foreground" : ""}
                >
                  <span aria-hidden="true">{p.emoji}</span>
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>
              Horário
            </Label>
            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="shift-start-time">Início</Label>
                <Input
                  id="shift-start-time"
                  className="min-h-11 min-w-0 max-w-full md:min-h-9"
                  required
                  type="time"
                  value={shownTimes?.start ?? ""}
                  onChange={(e) => changeTime("start", e.target.value)}
                  disabled={saving}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="shift-end-time">Fim</Label>
                <Input
                  id="shift-end-time"
                  className="min-h-11 min-w-0 max-w-full md:min-h-9"
                  required
                  type="time"
                  value={shownTimes?.end ?? ""}
                  onChange={(e) => changeTime("end", e.target.value)}
                  disabled={saving}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {customTimes
                ? <>Horário ajustado neste plantão.{" "}
                    <button type="button" className="underline" onClick={() => setCustomTimes(null)} disabled={saving}>
                      Usar padrão
                    </button></>
                : presetTimes
                  ? "Padrão do tipo e período."
                  : "00:00–01:00"}
              {shownTimes && endsNextDay(shownTimes) ? " Termina no dia seguinte." : ""}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor fixo">
              <Input
                key={`${shift?.id ?? "new"}-${typeId}`}
                name="base"
                type="number"
                min="0"
                step="0.01"
                defaultValue={
                  shift && shift.shift_type_id === typeId ? shift.base_amount : (selectedType?.base_amount ?? 0)
                }
                disabled={saving}
              />
            </Field>
            <Field label="Produção variável">
                <Input
                  key={`variable-${shift?.id ?? "new"}-${typeId}`}
                  name="variable"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={shift && shift.shift_type_id === typeId ? shift.variable_amount : 0}
                  disabled={saving}
                />
            </Field>
          </div>
          <Field label="Observações">
            <Input name="notes" defaultValue={shift?.notes ?? ""} disabled={saving} />
          </Field>
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <DialogFooter>
            {shift && onDelete && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => onDelete()}
                disabled={saving}
                className="w-full sm:mr-auto sm:w-auto"
              >
                <Trash2 strokeWidth={1.5} />
                Excluir
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !hospitalId || !typeId}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" strokeWidth={1.5} />
                  Salvando...
                </>
              ) : dates.length > 1 ? (
                `Salvar ${dates.length} plantões`
              ) : (
                "Salvar plantão"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function HospitalDialog({
  open,
  onOpenChange,
  hospital,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  hospital: Hospital | null;
  onSaved: () => Promise<unknown>;
}) {
  const [color, setColor] = useState("emerald");
  useEffect(() => {
    if (open) setColor(hospital?.color ?? "emerald");
  }, [open, hospital]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hospital ? "Editar hospital" : "Novo hospital"}</DialogTitle>
          <DialogDescription>Defina a identificação e a regra de pagamento.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const payload = {
              name: String(f.get("name")),
              color,
              payment_day: Number(f.get("day")),
              payment_delay: Number(f.get("delay")),
            };
            await saveHospital(hospital ? { ...payload, id: hospital.id } : payload);
            onOpenChange(false);
            await onSaved();
          }}
        >
          <Field label="Nome">
            <Input name="name" defaultValue={hospital?.name ?? ""} required />
          </Field>
          <Field label="Cor">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Cor do hospital">
              {Object.entries(colors).map(([name, className]) => {
                const selected = color === name;
                return (
                  <Button
                    key={name}
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Selecionar cor ${colorLabels[name] ?? name}`}
                    aria-pressed={selected}
                    onClick={() => setColor(name)}
                    className={selected ? "border-foreground bg-surface-raised" : ""}
                  >
                    <span className={`flex size-6 items-center justify-center rounded-full ${className}`}>
                      {selected && <Check className="size-4 text-primary-foreground" strokeWidth={1.5} />}
                    </span>
                  </Button>
                );
              })}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Dia do pagamento">
              <Input name="day" type="number" min="1" max="31" defaultValue={hospital?.payment_day ?? 10} />
            </Field>
            <Field label="Defasagem">
              <Select name="delay" defaultValue={String(hospital?.payment_delay ?? 1)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">M+0</SelectItem>
                  <SelectItem value="1">M+1</SelectItem>
                  <SelectItem value="2">M+2</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar hospital</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function TypeDialog({
  open,
  onOpenChange,
  value,
  hospitals,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: ShiftType | null;
  hospitals: Hospital[];
  onSaved: () => Promise<unknown>;
}) {
  const [hospitalId, setHospitalId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setHospitalId(value?.hospital_id ?? hospitals.find((h) => !h.archived)?.id ?? "");
      setSaving(false);
      setError("");
    }
  }, [open, value, hospitals]);
  function parseAmount(raw: string) {
    const normalized = raw.trim().replace(/\s/g, "");
    return Number(normalized.includes(",") ? normalized.replace(/\./g, "").replace(",", ".") : normalized);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const baseAmount = parseAmount(String(f.get("base") ?? ""));
    const hoursRaw = String(f.get("hours") ?? "").trim();
    const hours = hoursRaw ? parseAmount(hoursRaw) : null;
    const startTime = String(f.get("start_time") ?? "") || null;
    if (hours !== null && (!Number.isFinite(hours) || hours <= 0 || hours > 48)) {
      setError("Informe uma duração entre 1 e 48 horas.");
      return;
    }
    if (!hospitalId) {
      setError("Selecione um hospital.");
      return;
    }
    if (!name) {
      setError("Informe o nome do tipo de plantão.");
      return;
    }
    if (!Number.isFinite(baseAmount) || baseAmount < 0) {
      setError("Informe uma remuneração base válida.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { hospital_id: hospitalId, name, base_amount: baseAmount, hours, start_time: startTime };
      await saveShiftType(value ? { ...payload, id: value.id } : payload);
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(errorMessage(cause));
      setSaving(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{value ? "Editar tipo" : "Novo tipo de plantão"}</DialogTitle>
          <DialogDescription>Defina o hospital e a remuneração padrão deste formato.</DialogDescription>
        </DialogHeader>
        <form key={value?.id ?? "new"} className="space-y-4" noValidate onSubmit={submit}>
          <Field label="Hospital">
            <Select value={hospitalId} onValueChange={setHospitalId} disabled={saving}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um hospital" />
              </SelectTrigger>
              <SelectContent>
                {hospitals.filter((h) => !h.archived || h.id === value?.hospital_id).map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Nome">
            <Input name="name" defaultValue={value?.name ?? ""} disabled={saving} required />
          </Field>
          <Field label="Remuneração base">
            <Input
              name="base"
              type="text"
              inputMode="decimal"
              defaultValue={value?.base_amount ?? 0}
              disabled={saving}
              required
            />
          </Field>
          <Field label="Duração em horas (opcional)">
            <Input
              name="hours"
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 12"
              defaultValue={value?.hours ?? ""}
              disabled={saving}
            />
            <p className="text-xs text-muted-foreground">Diurno começa às 7h e noturno às 19h.</p>
          </Field>
          <Field label="Início fixo (opcional)">
            <Input name="start_time" type="time" defaultValue={value?.start_time ?? ""} disabled={saving} />
            <p className="text-xs text-muted-foreground">Se preenchido, vale para todo plantão deste tipo, de dia ou de noite.</p>
          </Field>
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !hospitalId}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" strokeWidth={1.5} />
                  Salvando...
                </>
              ) : (
                "Salvar tipo"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
type SortKey = "date" | "time" | "hospital" | "type" | "period" | "value" | "created";
type SortDir = "asc" | "desc";
const sortDefault: Record<SortKey, SortDir> = {
  date: "desc",
  time: "asc",
  hospital: "asc",
  type: "asc",
  period: "asc",
  value: "desc",
  created: "desc",
};
function sortShifts(rows: Shift[], key: SortKey, dir: SortDir, hospitals: Hospital[], types: ShiftType[]) {
  const name = (s: Shift) => hospitals.find((h) => h.id === s.hospital_id)?.name ?? "";
  const typeName = (s: Shift) => types.find((t) => t.id === s.shift_type_id)?.name ?? "";
  const value = (s: Shift) => Number(s.base_amount) + Number(s.variable_amount);
  const cmp = (a: Shift, b: Shift) => {
    switch (key) {
      case "date":
        return a.shift_date.localeCompare(b.shift_date);
      case "time":
        return (a.start_time ?? "").localeCompare(b.start_time ?? "");
      case "hospital":
        return name(a).localeCompare(name(b), "pt-BR");
      case "type":
        return typeName(a).localeCompare(typeName(b), "pt-BR");
      case "period":
        return periodRank(a.shift_period) - periodRank(b.shift_period);
      case "value":
        return value(a) - value(b);
      default:
        return a.created_at.localeCompare(b.created_at);
    }
  };
  return [...rows].sort((a, b) => {
    const r = cmp(a, b);
    return r !== 0 ? r * (dir === "asc" ? 1 : -1) : dir === "asc" ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
  });
}
function SortableTh({
  label,
  sortKey,
  active,
  dir,
  onSort,
  align,
}: {
  label: string;
  sortKey: SortKey;
  active: boolean;
  dir: SortDir;
  onSort: (k: SortKey) => void;
  align?: "right";
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={`px-3 py-2 ${align === "right" ? "text-right" : ""}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={`Ordenar por ${label}`}
        className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-foreground ${active ? "text-foreground" : ""}`}
      >
        {label}
        {active ? (
          dir === "asc" ? (
            <ChevronUp size={12} strokeWidth={1.5} />
          ) : (
            <ChevronDown size={12} strokeWidth={1.5} />
          )
        ) : (
          <ChevronsUpDown size={12} strokeWidth={1.5} className="opacity-40" />
        )}
      </button>
    </th>
  );
}
function ShiftsTableSection({
  shifts,
  hospitals,
  types,
  onEdit,
}: {
  shifts: Shift[];
  hospitals: Hospital[];
  types: ShiftType[];
  onEdit: (s: Shift) => void;
}) {
  const [month, setMonth] = useState("all");
  const [hospitalId, setHospitalId] = useState("all");
  const [typeId, setTypeId] = useState("all");
  const [period, setPeriod] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  function chooseSort(key: SortKey) {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(sortDefault[key]);
    }
  }
  const months = Array.from(new Set(shifts.map((s) => s.shift_date.slice(0, 7))))
    .sort()
    .reverse();
  const filtered = sortShifts(
    shifts.filter(
      (s) =>
        (month === "all" || s.shift_date.startsWith(month)) &&
        (hospitalId === "all" || s.hospital_id === hospitalId) &&
        (typeId === "all" || s.shift_type_id === typeId) &&
        (period === "all" || (s.shift_period ?? "none") === period),
    ),
    sortKey,
    sortDir,
    hospitals,
    types,
  );
  const sum = filtered.reduce((acc, s) => acc + Number(s.base_amount) + Number(s.variable_amount), 0);
  const selectClass = "h-9 w-full rounded-md border bg-surface px-2 text-sm";
  return (
    <section className="mb-8">
      <div className="mb-3">
        <h2 className="font-display text-lg font-semibold">Todos os plantões</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Clique no título de uma coluna para ordenar por ela. Clique em um plantão para editar.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div>
          <Label htmlFor="filter-month">Mês</Label>
          <select id="filter-month" value={month} onChange={(e) => setMonth(e.target.value)} className={selectClass}>
            <option value="all">Todos</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {format(parseISO(`${m}-01`), "MMMM yyyy", { locale: ptBR })}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="filter-hospital">Hospital</Label>
          <select
            id="filter-hospital"
            value={hospitalId}
            onChange={(e) => setHospitalId(e.target.value)}
            className={selectClass}
          >
            <option value="all">Todos</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="filter-type">Tipo</Label>
          <select id="filter-type" value={typeId} onChange={(e) => setTypeId(e.target.value)} className={selectClass}>
            <option value="all">Todos</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="filter-period">Período</Label>
          <select id="filter-period" value={period} onChange={(e) => setPeriod(e.target.value)} className={selectClass}>
            <option value="all">Todos</option>
            {PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.emoji} {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <SortableTh label="Data" sortKey="date" active={sortKey === "date"} dir={sortDir} onSort={chooseSort} />
              <SortableTh label="Horário" sortKey="time" active={sortKey === "time"} dir={sortDir} onSort={chooseSort} />
              <SortableTh
                label="Hospital"
                sortKey="hospital"
                active={sortKey === "hospital"}
                dir={sortDir}
                onSort={chooseSort}
              />
              <SortableTh label="Tipo" sortKey="type" active={sortKey === "type"} dir={sortDir} onSort={chooseSort} />
              <SortableTh
                label="Período"
                sortKey="period"
                active={sortKey === "period"}
                dir={sortDir}
                onSort={chooseSort}
              />
              <SortableTh
                label="Valor"
                sortKey="value"
                active={sortKey === "value"}
                dir={sortDir}
                onSort={chooseSort}
                align="right"
              />
              <SortableTh
                label="Cadastrado em"
                sortKey="created"
                active={sortKey === "created"}
                dir={sortDir}
                onSort={chooseSort}
              />
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const h = hospitals.find((x) => x.id === s.hospital_id);
              const t = types.find((x) => x.id === s.shift_type_id);
              const hours = timeRangeLabel(s.start_time, s.end_time);
              return (
                <tr
                  key={s.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Editar plantão ${h?.name ?? "Hospital"} em ${format(parseISO(s.shift_date), "dd/MM/yyyy")}${hours ? ` ${hours}` : ""}`}
                  onClick={() => onEdit(s)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onEdit(s);
                    }
                  }}
                  className="cursor-pointer border-b last:border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current hover:bg-surface-raised"
                >
                  <td className="px-3 py-2 font-mono text-xs">{format(parseISO(s.shift_date), "dd/MM/yyyy")}</td>
                  <td className="px-3 py-2 font-mono text-xs">{hours || "—"}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      {s.is_pending && <span aria-label="Pendente">🚨</span>}
                      <span className={`size-2.5 shrink-0 rounded-full ${colors[h?.color ?? "emerald"]}`} />
                      {h?.name ?? "Hospital"}
                    </span>
                  </td>
                  <td className="px-3 py-2">{t?.name ?? "Plantão"}</td>
                  <td className="px-3 py-2">{periodEmoji(s.shift_period) || "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs">
                    {brl(Number(s.base_amount) + Number(s.variable_amount))}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                    {format(parseISO(s.created_at), "dd/MM/yyyy HH:mm")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="p-6 text-center text-sm text-muted-foreground">Nenhum plantão com esses filtros.</p>
        )}
      </div>
      <p className="mt-2 text-right text-xs text-muted-foreground">
        {filtered.length === 1 ? "1 plantão" : `${filtered.length} plantões`} ·{" "}
        <span className="font-mono">{brl(sum)}</span>
      </p>
    </section>
  );
}

function parseMoney(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t.replace(/[R$\s.]/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}
function PasswordSection() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    if (next.length < 6) {
      setStatus("error");
      setMessage("A nova senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (next !== confirm) {
      setStatus("error");
      setMessage("A confirmação não confere com a nova senha.");
      return;
    }
    setStatus("saving");
    try {
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      setStatus("saved");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (caught) {
      setStatus("error");
      setMessage(
        caught instanceof Error && caught.message
          ? "Não foi possível trocar a senha. Confira a senha atual e tente novamente."
          : "Não foi possível trocar a senha. Confira a senha atual e tente novamente.",
      );
    }
  }
  return (
    <section className="mb-8">
      <h2 className="font-display text-lg font-semibold">Senha</h2>
      <p className="mt-1 text-sm text-muted-foreground">Troque a senha da sua conta.</p>
      <form onSubmit={submit} noValidate className="mt-4 max-w-sm space-y-3">
        <div>
          <Label htmlFor="current-password">Senha atual</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              setStatus("idle");
              setMessage("");
            }}
            className="mt-1"
            required
          />
        </div>
        <div>
          <Label htmlFor="new-password">Nova senha</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              setStatus("idle");
              setMessage("");
            }}
            className="mt-1"
            required
          />
        </div>
        <div>
          <Label htmlFor="confirm-password">Confirmar nova senha</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setStatus("idle");
              setMessage("");
            }}
            className="mt-1"
            required
          />
        </div>
        <Button type="submit" variant="outline" disabled={status === "saving" || !current || !next || !confirm}>
          {status === "saving" ? (
            <Loader2 className="animate-spin" strokeWidth={1.5} />
          ) : status === "saved" ? (
            <Check strokeWidth={1.5} />
          ) : null}
          Salvar nova senha
        </Button>
      </form>
      <p
        aria-live="polite"
        className={`mt-2 text-sm ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}
      >
        {status === "error" ? message : status === "saved" ? "Senha atualizada." : ""}
      </p>
    </section>
  );
}
function DefaultGoalSection({ value, onSave }: { value: number | null; onSave: (v: number | null) => Promise<void> }) {
  const [text, setText] = useState(value === null ? "" : String(value).replace(".", ","));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseMoney(text);
    if (Number.isNaN(n)) {
      setStatus("error");
      return;
    }
    setStatus("saving");
    try {
      await onSave(n);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }
  return (
    <section className="mb-8">
      <h2 className="font-display text-lg font-semibold">Meta de faturamento</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Meta mensal padrão. Você pode ajustar um mês específico no painel de recebimentos.
      </p>
      <form onSubmit={submit} noValidate className="mt-4 flex max-w-sm items-end gap-2">
        <div className="flex-1">
          <Label htmlFor="default-goal">Valor mensal</Label>
          <Input
            id="default-goal"
            inputMode="decimal"
            placeholder="Ex.: 20000"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setStatus("idle");
            }}
            className="mt-1 font-mono"
          />
        </div>
        <Button type="submit" variant="outline" disabled={status === "saving"}>
          {status === "saving" ? (
            <Loader2 className="animate-spin" strokeWidth={1.5} />
          ) : status === "saved" ? (
            <Check strokeWidth={1.5} />
          ) : null}
          Salvar
        </Button>
      </form>
      <p
        aria-live="polite"
        className={`mt-2 text-sm ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}
      >
        {status === "error" ? "Valor inválido ou erro ao salvar." : status === "saved" ? "Meta salva." : ""}
      </p>
    </section>
  );
}
function GoalLine({
  total,
  goal,
  custom,
  onSave,
  hidden = false,
}: {
  total: number;
  goal: number | null;
  custom: boolean;
  onSave: (v: number | null) => Promise<void>;
  hidden?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(custom && goal !== null ? String(goal).replace(".", ",") : "");
  const [saving, setSaving] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseMoney(text);
    if (Number.isNaN(n)) return;
    setSaving(true);
    try {
      await onSave(n);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }
  if (editing)
    return (
      <form onSubmit={submit} noValidate className="mt-4 flex items-center gap-2 border-t border-sidebar-border pt-3">
        <Input
          aria-label="Meta deste mês"
          autoFocus
          inputMode="decimal"
          placeholder="Vazio = meta padrão"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="h-8 bg-transparent font-mono text-xs text-sidebar-foreground"
        />
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          disabled={saving}
          className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          {saving ? <Loader2 className="animate-spin" strokeWidth={1.5} /> : <Check strokeWidth={1.5} />}
        </Button>
      </form>
    );
  const remaining = goal === null ? 0 : Math.max(goal - total, 0);
  const pct = goal ? Math.min((total / goal) * 100, 100) : 0;
  return (
    <div className="mt-4 border-t border-sidebar-border pt-3 text-xs text-sidebar-muted">
      {goal === null ? (
        <button type="button" onClick={() => setEditing(true)} className="hover:text-sidebar-foreground">
          Definir meta deste mês
        </button>
      ) : (
        <>
          <div className="h-1 overflow-hidden rounded-full bg-sidebar-accent">
            <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span>
              Meta <span className="font-mono"><Amount hidden={hidden}>{brlWhole(goal)}</Amount></span>
              {custom ? " · deste mês" : ""}
            </span>
            <span className="flex items-center gap-1">
              {remaining > 0 ? (
                <>
                  Faltam <span className="font-mono"><Amount hidden={hidden}>{brlWhole(remaining)}</Amount></span>
                </>
              ) : (
                "Meta atingida"
              )}
              <button
                type="button"
                aria-label="Ajustar meta deste mês"
                aria-hidden={hidden}
                disabled={hidden}
                onClick={() => setEditing(true)}
                className={`ml-1 rounded p-1 hover:text-sidebar-foreground ${hidden ? "pointer-events-none blur-[2px]" : ""}`}
              >
                <Pencil size={12} strokeWidth={1.5} />
              </button>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

/** Shrink order shared by every label: 0 name+emoji+amount, 1 name+amount, 2 centered name+emoji, 3 centered name. */
function MonthShiftLabel({ name, emoji, amount, amountText, level, dense = false, onFit }: { name: string; emoji: string; amount: ReactNode; amountText: string; level: number; dense?: boolean; onFit?: (id: string, level: number | null) => void }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const plainRef = useRef<HTMLSpanElement>(null);
  const shortRef = useRef<HTMLSpanElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!onFit || !box || !fullRef.current || !plainRef.current || !shortRef.current) return;
    const check = () => {
      const w = box.clientWidth;
      const wide = window.matchMedia("(min-width: 640px)").matches;
      const fits = (el: HTMLSpanElement | null) => !!el && el.scrollWidth <= w;
      const own = wide && fits(fullRef.current) ? 0 : wide && fits(plainRef.current) ? 1 : !emoji || fits(shortRef.current) ? 2 : 3;
      onFit(id, own);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
      onFit(id, null);
    };
  }, [name, emoji, amountText, id, onFit]);
  const nameWithEmoji = emoji ? `${name} ${emoji}` : name;
  const probe = "pointer-events-none invisible absolute left-0 top-0 flex gap-1 whitespace-nowrap px-1 font-medium leading-3";
  return (
    <span ref={boxRef} className={`relative flex min-w-0 items-center justify-center gap-1 ${dense ? "px-0 py-1" : "px-1 py-1"}`}>
      <span ref={fullRef} aria-hidden="true" className={`${probe} text-[10px]`}>
        <span>{nameWithEmoji}</span>
        <span className="font-mono text-[9px]">{amount}</span>
      </span>
      <span ref={plainRef} aria-hidden="true" className={`${probe} text-[10px]`}>
        <span>{name}</span>
        <span className="font-mono text-[9px]">{amount}</span>
      </span>
      <span ref={shortRef} data-short-probe aria-hidden="true" className={`${probe} text-[9px]`}>{nameWithEmoji}</span>
      {level <= 1 ? (
        <>
          <span className="min-w-0 flex-1 whitespace-nowrap text-left text-[10px] font-medium leading-3">{level === 0 ? nameWithEmoji : name}</span>
          <span className="shrink-0 font-mono text-[9px] leading-3">{amount}</span>
        </>
      ) : (
        <span className={dense ? "min-w-0 truncate text-center text-[8px] font-medium leading-3" : "min-w-0 text-center text-[9px] font-medium leading-3 [overflow-wrap:anywhere]"}>{level === 2 ? nameWithEmoji : name}</span>
      )}
    </span>
  );
}
