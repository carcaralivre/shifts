export type AgendaView = "month" | "week";
export type FinancialPreference = Record<AgendaView, boolean>;
export const DEFAULT_FINANCIAL_PREFERENCE: FinancialPreference = { month: true, week: false };

export function financialPreferenceKey(userId: string) {
  return `agenda-financial-panel:${userId}`;
}

export function parseFinancialPreference(value: string | null): FinancialPreference {
  try {
    const parsed: unknown = value ? JSON.parse(value) : null;
    if (typeof parsed === "object" && parsed !== null && "month" in parsed && "week" in parsed && typeof parsed.month === "boolean" && typeof parsed.week === "boolean") {
      return { month: parsed.month, week: parsed.week };
    }
  } catch { /* Fall back when browser storage is unavailable or malformed. */ }
  return { ...DEFAULT_FINANCIAL_PREFERENCE };
}