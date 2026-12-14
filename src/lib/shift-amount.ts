/** Variable production is available for every shift, independent of its type. */
export function variableAmount(value: FormDataEntryValue | null): number {
  return Number(value || 0);
}