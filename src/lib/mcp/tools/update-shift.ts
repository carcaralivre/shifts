import { PERIOD_KEYS } from "@/lib/shift-time";
import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const time = z.string().regex(/^\d{2}:\d{2}$/);
export default defineTool({
  name: "update_shift",
  title: "Editar plantão",
  description: "Edita campos de um plantão existente do médico conectado; só os campos enviados mudam.",
  inputSchema: {
    id: z.string().uuid().describe("ID do plantão (de list_shifts)."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    shift_type_id: z.string().uuid().optional().describe("Novo tipo (também atualiza o hospital)."),
    period: z.enum(PERIOD_KEYS).optional(),
    start_time: time.optional(),
    end_time: time.optional(),
    base_amount: z.number().nonnegative().optional(),
    variable_amount: z.number().nonnegative().optional().describe("Produção variável disponível em qualquer plantão; omitir mantém o valor salvo."),
    notes: z.string().max(500).optional(),
    pending: z.boolean().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (a, ctx) => {
    const db = supabaseForUser(ctx);
    const patch: Record<string, string | number | boolean | null> = {};
    if (a.shift_type_id) {
      const t = await db.from("shift_types").select("hospital_id").eq("id", a.shift_type_id).maybeSingle();
      if (t.error || !t.data?.hospital_id) return { content: [{ type: "text", text: "Tipo de plantão não encontrado." }], isError: true };
      patch["shift_type_id"] = a.shift_type_id; patch["hospital_id"] = t.data.hospital_id;
    }
    if (a.date) patch["shift_date"] = a.date;
    if (a.period) patch["shift_period"] = a.period;
    if (a.start_time) patch["start_time"] = a.start_time;
    if (a.end_time) patch["end_time"] = a.end_time;
    if (a.base_amount !== undefined) patch["base_amount"] = a.base_amount;
    if (a.variable_amount !== undefined) patch["variable_amount"] = a.variable_amount;
    if (a.notes !== undefined) patch["notes"] = a.notes;
    if (a.pending !== undefined) patch["is_pending"] = a.pending;
    if (!Object.keys(patch).length) return { content: [{ type: "text", text: "Nada para alterar." }], isError: true };
    const { data, error } = await db.from("shifts").update(patch).eq("id", a.id).select("id");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data?.length) return { content: [{ type: "text", text: "Plantão não encontrado." }], isError: true };
    return { content: [{ type: "text", text: "Plantão atualizado." }], structuredContent: { id: a.id } };
  },
});
