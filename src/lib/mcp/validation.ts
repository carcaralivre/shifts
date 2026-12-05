import { z } from "zod";

export const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const monthValue = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const financeMonth = monthValue.refine((value) => value >= "2026-09", {
  message: "O financeiro começa em setembro de 2026 (2026-09).",
});
export const timeValue = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const hospitalColor = z.enum([
  "emerald",
  "sage",
  "olive",
  "teal",
  "blue",
  "gray",
  "gold",
  "cocoa",
  "rose",
  "plum",
]);
