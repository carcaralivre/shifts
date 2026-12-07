import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock("../supabase", () => ({
  supabaseForUser: vi.fn(() => ({ from: vi.fn(() => ({ select: mocks.select })) })),
}));

import listDayMarks from "./list-day-marks";

type ToolContext = Parameters<typeof listDayMarks.handler>[1];
const context = {} as ToolContext;

function mockRows(data: Array<{ mark_date: string; mark_type: string }>) {
  const order = vi.fn().mockResolvedValue({ data, error: null });
  const lte = vi.fn(() => ({ order }));
  const gte = vi.fn(() => ({ lte }));
  mocks.select.mockReturnValue({ gte });
  return { gte, lte, order };
}

describe("list_day_marks", () => {
  beforeEach(() => mocks.select.mockReset());

  it("traz cada marcação com o significado que o médico usa", async () => {
    mockRows([
      { mark_date: "2026-12-07", mark_type: "red" },
      { mark_date: "2026-12-08", mark_type: "gray" },
    ]);
    const result = await listDayMarks.handler({ from: "2026-12-01", to: "2026-12-31" }, context);
    expect(result.structuredContent).toEqual({
      marks: [
        { date: "2026-12-07", mark: "red", meaning: "urgente" },
        { date: "2026-12-08", mark: "gray", meaning: "atenção" },
      ],
    });
  });

  it("limita a consulta ao intervalo pedido", async () => {
    const { gte, lte } = mockRows([]);
    await listDayMarks.handler({ from: "2026-12-01", to: "2026-12-31" }, context);
    expect(gte).toHaveBeenCalledWith("mark_date", "2026-12-01");
    expect(lte).toHaveBeenCalledWith("mark_date", "2026-12-31");
  });
});
