/** Variable production is available for every shift, independent of its type. */
export function variableAmount(value: FormDataEntryValue | null): number {
  return Number(value || 0);
}

/** Compact calendar labels use thousands, without a currency prefix. */
export function calendarAmount(value: number): string {
  return `${new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 1000)}K`;
}