import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

function relName(v: unknown): string | null {
  const row: unknown = Array.isArray(v) ? v[0] : v;
  return row && typeof row === "object" && "name" in row && typeof row.name === "string" ? row.name : null;
}
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export default defineTool({
  name: "list_shifts",
  title: "Listar plantões",
  description: "Lista os plantões do médico conectado entre duas datas (horários em America/Sao_Paulo).",
  inputSchema: { from: date.describe("Data inicial, AAAA-MM-DD."), to: date.describe("Data final, AAAA-MM-DD.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to }, ctx) => {
    const { data, error } = await supabaseForUser(ctx)
      .from("shifts")
      .select("id,shift_date,start_time,end_time,shift_period,base_amount,variable_amount,notes,is_pending,hospitals(name),shift_types(name)")
      .gte("shift_date", from).lte("shift_date", to).order("shift_date").limit(500);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const shifts = (data ?? []).map((s) => {
      const hospital = relName(s.hospitals);
      const type = relName(s.shift_types);
      return { id: s.id, date: s.shift_date, start_time: s.start_time, end_time: s.end_time, period: s.shift_period, hospital: hospital ?? null, type: type ?? null, base_amount: Number(s.base_amount), variable_amount: Number(s.variable_amount), notes: s.notes, pending: s.is_pending };
    });
    return { content: [{ type: "text", text: JSON.stringify(shifts) }], structuredContent: { shifts } };
  },
});
