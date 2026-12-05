export const DEFAULT_FINANCIAL_OPEN = true;

export function financialPreferenceKey(userId: string) {
  return `agenda-financial-panel:${userId}`;
}

/** One shared open/closed choice for month and week; older saves kept per view use the month value. */
export function parseFinancialOpen(value: string | null): boolean {
  try {
    const parsed: unknown = value ? JSON.parse(value) : null;
    if (typeof parsed === "boolean") return parsed;
    if (typeof parsed === "object" && parsed !== null && "month" in parsed && typeof parsed.month === "boolean") return parsed.month;
  } catch { /* Fall back when browser storage is unavailable or malformed. */ }
  return DEFAULT_FINANCIAL_OPEN;
}
