import { expect, it } from "vitest";
import { financialPreferenceKey, parseFinancialOpen } from "./agenda-preferences";

it("starts open before a saved choice", () => {
  expect(parseFinancialOpen(null)).toBe(true);
});
it("keeps one saved choice for month and week", () => {
  expect(parseFinancialOpen("false")).toBe(false);
  expect(parseFinancialOpen("true")).toBe(true);
});
it("reuses the month value from older per-view saves", () => {
  expect(parseFinancialOpen('{"month":false,"week":true}')).toBe(false);
});
it("isolates preferences between users", () => {
  expect(financialPreferenceKey("doctor-a")).not.toBe(financialPreferenceKey("doctor-b"));
});
it("ignores invalid saved choices", () => {
  expect(parseFinancialOpen('"nope"')).toBe(true);
});
