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
  it("numera a semana dom–sáb pelo ano que contém a maioria dos dias", () => {
    expect(weekOfYear(new Date(2026, 0, 4))).toBe(1);
    expect(weekOfYear(new Date(2026, 10, 29))).toBe(48);
  });
  it("não pula nem repete semana na virada do ano", () => {
    expect(weekOfYear(new Date(2026, 11, 20))).toBe(51);
    expect(weekOfYear(new Date(2026, 11, 27))).toBe(52);
    expect(weekOfYear(new Date(2027, 0, 3))).toBe(1);
    expect(weekOfYear(new Date(2027, 0, 10))).toBe(2);
  });
  it("numera cada semana em sequência por dez anos", () => {
    let week = new Date(2025, 0, 5);
    let previous = weekOfYear(week);
    for (let i = 0; i < 530; i++) {
      week = new Date(week.getFullYear(), week.getMonth(), week.getDate() + 7);
      const current = weekOfYear(week);
      expect(current === previous + 1 || (current === 1 && previous >= 52)).toBe(true);
      previous = current;
    }
  });
});