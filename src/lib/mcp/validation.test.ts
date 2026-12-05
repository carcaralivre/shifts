import { describe, expect, it } from "vitest";
import { financeMonth, hospitalColor } from "./validation";

describe("regras das ferramentas de agentes", () => {
  it("bloqueia o financeiro até agosto de 2026 e permite setembro", () => {
    expect(financeMonth.safeParse("2026-08").success).toBe(false);
    expect(financeMonth.safeParse("2026-09").success).toBe(true);
  });

  it("não aceita vermelho como cor de hospital", () => {
    expect(hospitalColor.safeParse("red").success).toBe(false);
    expect(hospitalColor.safeParse("rose").success).toBe(true);
  });
});
