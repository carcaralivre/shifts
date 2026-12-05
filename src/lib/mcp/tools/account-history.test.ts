import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../supabase", () => ({ supabaseForUser: vi.fn(() => ({ rpc: mocks.rpc })) }));

import { historyTimestamp } from "../history-validation";
import previewRestore from "./preview-account-restore";
import restoreAccount from "./restore-account-state";

type ToolContext = Parameters<typeof restoreAccount.handler>[1];
const context = {} as ToolContext;
const target_at = "2050-02-20T10:20:00-03:00";
const id = "123e4567-e89b-42d3-a456-426614174000";

describe("histórico e restauração por horário", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("interpreta 20/02/2050 às 10:20 de São Paulo como 13:20 UTC", () => {
    expect(historyTimestamp.parse(target_at)).toBe(target_at);
    expect(new Date(target_at).toISOString()).toBe("2050-02-20T13:20:00.000Z");
  });

  it("recusa horário sem fuso e datas impossíveis para não restaurar outro instante", () => {
    expect(historyTimestamp.safeParse("2050-02-20T10:20:00").success).toBe(false);
    expect(historyTimestamp.safeParse("2050-02-30T10:20:00-03:00").success).toBe(false);
  });

  it("exige confirmação explícita, nunca assume que foi concedida", () => {
    const schema = restoreAccount.inputSchema;
    if (!schema) throw new Error("Esquema de restauração ausente.");
    expect(schema.confirmed.safeParse(false).success).toBe(false);
    expect(schema.confirmed.safeParse(undefined).success).toBe(false);
    expect(schema.confirmed.safeParse(true).success).toBe(true);
  });

  it("obtém uma prévia da conta conectada sem receber identidade nos argumentos", async () => {
    const preview = { history_started_at: "2049-01-01T00:00:00Z", target_at, latest_change_id: id, change_count: 2, counts: { shifts: 2 }, can_restore: true };
    mocks.rpc.mockResolvedValue({ data: preview, error: null });
    const result = await previewRestore.handler({ target_at }, context);
    expect(mocks.rpc).toHaveBeenCalledWith("preview_account_restore", { target_at });
    expect(result.structuredContent).toEqual(preview);
    const schema = restoreAccount.inputSchema;
    if (!schema) throw new Error("Esquema de restauração ausente.");
    expect(Object.keys(schema)).not.toContain("user_id");
  });

  it("envia o identificador da prévia para impedir que alterações posteriores sejam desfeitas sem nova confirmação", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "A conta mudou desde a prévia." } });
    const args = { target_at, expected_latest_id: id, confirmed: true as const };
    const result = await restoreAccount.handler(args, context);
    expect(mocks.rpc).toHaveBeenCalledWith("restore_account_state", args);
    expect(result).toMatchObject({ isError: true });
    expect(result).not.toHaveProperty("structuredContent");
  });

  it("retorna o horário restaurado e o número de alterações realmente desfeitas", async () => {
    const restored = { restoration_id: id, target_at, reversed_changes: 3, scope: ["shifts", "hospitals", "shift_types", "payments_received", "revenue_goals", "day_marks"] };
    mocks.rpc.mockResolvedValue({ data: restored, error: null });
    const result = await restoreAccount.handler({ target_at, expected_latest_id: id, confirmed: true }, context);
    expect(result.structuredContent).toEqual(restored);
  });
});