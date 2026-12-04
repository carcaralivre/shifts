import { expect, it } from "vitest";
import { financialPreferenceKey, parseFinancialPreference } from "./agenda-preferences";

it("starts with month open and week collapsed before a saved choice", () => {
  expect(parseFinancialPreference(null)).toEqual({ month: true, week: false });
});
it("keeps separate saved choices for month and week", () => {
  expect(parseFinancialPreference('{"month":false,"week":true}')).toEqual({ month: false, week: true });
});
it("isolates preferences between users", () => {
  expect(financialPreferenceKey("doctor-a")).not.toBe(financialPreferenceKey("doctor-b"));
});
it("ignores invalid saved choices", () => {
  expect(parseFinancialPreference('{"month":"false","week":true}')).toEqual({ month: true, week: false });
});