import { describe, expect, it } from "vitest";
import { defaultTimes, resolveTimes, endsNextDay, timeRangeLabel } from "./shift-time";

describe("shift times", () => {
  it("12h diurno = 07:00-19:00", () => expect(defaultTimes(12, "day")).toEqual({ start: "07:00", end: "19:00" }));
  it("12h noturno = 19:00-07:00 do dia seguinte", () => {
    const r = defaultTimes(12, "night");
    expect(r).toEqual({ start: "19:00", end: "07:00" });
    expect(r && endsNextDay(r)).toBe(true);
  });
  it("6h diurno = 07-13, noturno = 13-19", () => {
    expect(defaultTimes(6, "day")).toEqual({ start: "07:00", end: "13:00" });
    expect(defaultTimes(6, "night")).toEqual({ start: "13:00", end: "19:00" });
  });
  it("5h = 19-00 e 3h = 19-22, com qualquer período", () => {
    expect(defaultTimes(5, null)).toEqual({ start: "19:00", end: "00:00" });
    expect(defaultTimes(3, "day")).toEqual({ start: "19:00", end: "22:00" });
  });
  it("sem período conta como diurno", () => {
    expect(defaultTimes(12, null)).toEqual({ start: "07:00", end: "19:00" });
    expect(defaultTimes(6, null)).toEqual({ start: "07:00", end: "13:00" });
  });
  it("início fixo do tipo vence o período", () =>
    expect(resolveTimes({ start_time: null, end_time: null, shift_period: "day" }, 6, "13:00")).toEqual({ start: "13:00", end: "19:00" }));
  it("sem horas no tipo não tem horário", () => expect(defaultTimes(null, "day")).toBeNull());
  it("plantão sem horário nem duração recebe 00:00–01:00", () =>
    expect(resolveTimes({ start_time: null, end_time: null, shift_period: null }, null)).toEqual({ start: "00:00", end: "01:00" }));
  it("horário próprio substitui o padrão", () =>
    expect(resolveTimes({ start_time: "08:00", end_time: "14:00", shift_period: "day" }, 12)).toEqual({ start: "08:00", end: "14:00" }));
  it("rótulo de horário em horas cheias", () => {
    expect(timeRangeLabel("07:00", "19:00")).toBe("07h – 19h");
    expect(timeRangeLabel("19:00", "07:00")).toBe("19h – 07h");
    expect(timeRangeLabel(null, null)).toBe("");
  });
});

describe("partial periods", () => {
  it("fill their own window", () => {
    expect(resolveTimes({ start_time: null, end_time: null, shift_period: "morning" }, 12)).toEqual({ start: "07:00", end: "13:00" });
    expect(resolveTimes({ start_time: null, end_time: null, shift_period: "afternoon" }, 12)).toEqual({ start: "13:00", end: "19:00" });
    expect(resolveTimes({ start_time: null, end_time: null, shift_period: "cinderella" }, 12)).toEqual({ start: "19:00", end: "00:00" });
  });
});
