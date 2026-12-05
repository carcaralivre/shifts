import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ delete: vi.fn() }));
vi.mock("../supabase", () => ({
  supabaseForUser: vi.fn(() => ({ from: vi.fn(() => ({ delete: mocks.delete })) })),
}));

import deleteShift from "./delete-shift";

type ToolContext = Parameters<typeof deleteShift.handler>[1];
const context = {} as ToolContext;

function mockDelete(data: Array<{ id: string }>) {
  const select = vi.fn().mockResolvedValue({ data, error: null });
  const eq = vi.fn(() => ({ select }));
  mocks.delete.mockReturnValue({ eq });
  return { eq, select };
}

describe("delete_shift", () => {
  beforeEach(() => mocks.delete.mockReset());

  it("exclui somente pelo ID e confirma quando uma linha foi removida", async () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    const { eq } = mockDelete([{ id }]);
    const result = await deleteShift.handler({ id }, context);
    expect(eq).toHaveBeenCalledWith("id", id);
    expect(result).not.toHaveProperty("isError");
    expect(result.structuredContent).toEqual({ id });
  });

  it("informa não encontrado quando nenhuma linha da conta foi excluída", async () => {
    mockDelete([]);
    const result = await deleteShift.handler({ id: "123e4567-e89b-42d3-a456-426614174000" }, context);
    expect(result).toMatchObject({ isError: true });
  });
});
