import { describe, expect, it } from "vitest";
import { calendarAmount, variableAmount } from "./shift-amount";

describe("variable production pay", () => {
  it("starts at zero when no additional amount is entered", () => {
    expect(variableAmount(null)).toBe(0);
    expect(variableAmount("")).toBe(0);
    expect(variableAmount("0")).toBe(0);
  });

  it("keeps the entered amount without a type-level permission", () => {
    expect(variableAmount("250.50")).toBe(250.5);
  });
});

describe("calendar amounts", () => {
  it("formats R$2.500 as 2,5K", () => {
    expect(calendarAmount(2500)).toBe("2,5K");
  });

  it("formats R$711 as 0,7K", () => {
    expect(calendarAmount(711)).toBe("0,7K");
  });
});