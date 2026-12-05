export type AmountsVisibility = "hidden" | "visible";
export const DEFAULT_AMOUNTS_VISIBILITY: AmountsVisibility = "hidden";

export function amountsVisibilityKey(userId: string) {
  return `agenda-amounts-visibility:${userId}`;
}

export function parseAmountsVisibility(value: string | null): AmountsVisibility {
  if (value === "visible") return "visible";
  if (value === "hidden") return "hidden";
  return DEFAULT_AMOUNTS_VISIBILITY;
}

export function nextAmountsVisibility(current: AmountsVisibility): AmountsVisibility {
  return current === "hidden" ? "visible" : "hidden";
}
