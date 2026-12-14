import { describe, expect, it } from "vitest";
import { variableAmount } from "./shift-amount";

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