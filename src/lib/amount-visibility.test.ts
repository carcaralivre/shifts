import { expect, it } from "vitest";
import {
  amountsVisibilityKey,
  nextAmountsVisibility,
  parseAmountsVisibility,
} from "./amount-visibility";

it("starts with amounts blurred before a saved choice", () => {
  expect(parseAmountsVisibility(null)).toBe("hidden");
});
it("keeps the saved choice from the last session", () => {
  expect(parseAmountsVisibility("visible")).toBe("visible");
  expect(parseAmountsVisibility("hidden")).toBe("hidden");
});
it("ignores invalid saved choices", () => {
  expect(parseAmountsVisibility("maybe")).toBe("hidden");
});
it("isolates preferences between users", () => {
  expect(amountsVisibilityKey("doctor-a")).not.toBe(amountsVisibilityKey("doctor-b"));
});
it("toggles between blurred and readable", () => {
  expect(nextAmountsVisibility("hidden")).toBe("visible");
  expect(nextAmountsVisibility("visible")).toBe("hidden");
});
