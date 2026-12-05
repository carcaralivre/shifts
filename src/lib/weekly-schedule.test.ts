import { describe, expect, it } from "vitest";
import { scheduleChange, shiftEventDates, weekOfYear, SNAP_MINUTES } from "./weekly-schedule";
import type { Shift, ShiftType } from "./medical-data";

const shift: Shift = { id: "test", hospital_id: "hospital", shift_type_id: "type", shift_date: "2026-12-04", start_time: null, end_time: null, shift_period: "night", base_amount: 10000, variable_amount: 250, notes: null, is_pending: false, created_at: "2026-12-01" };
const type: ShiftType = { id: "type", hospital_id: "hospital", name: "12h", hours: 12, start_time: null, base_amount: 10000, has_variable: true, archived: false };

describe("weekly schedule", () => {
  it("encaixa em passos de 30 minutos", () => expect(SNAP_MINUTES).toBe(30));
  it("12h noturno continua na data seguinte", () => {
    expect(shiftEventDates(shift, type)).toEqual({ start: "2026-12-04T19:00:00", end: "2026-12-05T07:00:00", allDay: false });
  });
  it("mantém início fixo HSCP de 13h até 19h", () => {
    expect(shiftEventDates(shift, { ...type, hours: 6, start_time: "13:00" })).toEqual({ start: "2026-12-04T13:00:00", end: "2026-12-04T19:00:00", allDay: false });
  });
  it("sem duração recebe 00:00 até 01:00, nunca dia inteiro", () => {
    expect(shiftEventDates(shift, { ...type, hours: null })).toEqual({ start: "2026-12-04T00:00:00", end: "2026-12-04T01:00:00", allDay: false });
  });
  it("não permite salvar plantão de dia inteiro", () => {
    expect(() => scheduleChange(new Date("2026-12-04T00:00:00Z"), null, true)).toThrow("Todos os plantões precisam de horário.");
  });
  it("arraste altera somente data e horários, sem alterar valor ou tipo", () => {
    const change = scheduleChange(new Date("2026-12-05T19:30:00Z"), new Date("2026-12-06T07:30:00Z"), false);
    expect(change).toEqual({ shift_date: "2026-12-05", start_time: "19:30", end_time: "07:30" });
    const updated = { ...shift, ...change };
    expect(updated.base_amount).toBe(10000);
    expect(updated.variable_amount).toBe(250);
    expect(updated.shift_type_id).toBe("type");
    expect(updated.shift_period).toBe("night");
  });
  it("redimensionamento salva horário próprio sobre o padrão", () => {
    const change = scheduleChange(new Date("2026-12-04T19:00:00Z"), new Date("2026-12-04T22:30:00Z"), false);
    expect(shiftEventDates({ ...shift, ...change }, type).end).toBe("2026-12-04T22:30:00");
  });
  it("não permite duração acima de um dia que o horário próprio não pode representar", () => {
    expect(() => scheduleChange(new Date("2026-12-04T19:00:00Z"), new Date("2026-12-06T07:00:00Z"), false)).toThrow();
  });
  it("numer a semana dom–sáb dentro do ano", () => {
    expect(weekOfYear(new Date("2026-11-29T00:00:00Z"))).toBe(49);
    expect(weekOfYear(new Date("2026-01-04T00:00:00Z"))).toBe(2);
    expect(weekOfYear(new Date("2026-12-27T00:00:00Z"))).toBe(53);
  });
});