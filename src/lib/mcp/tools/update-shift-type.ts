import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { timeValue } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "update_shift_type",
  title: "Editar ou arquivar tipo de plantão",
  description: "Edita os padrões de um tipo ou o arquiva sem apagar plantões antigos; só os campos enviados mudam.",
  inputSchema: {
    id: z.string().uuid(),
    hospital_id: z.string().uuid().optional().describe("Novo hospital ativo."),
    name: z.string().trim().min(1).max(100).optional(),
    base_amount: z.number().nonnegative().optional(),
    has_variable: z.boolean().optional(),
    hours: z.number().positive().max(48).nullable().optional(),
    start_time: timeValue.nullable().optional(),
    archived: z.boolean().optional().describe("Arquivar não altera nem exclui o histórico de plantões."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (a, ctx) => {
    const db = supabaseForUser(ctx);
    if (a.hospital_id) {
      const hospital = await db.from("hospitals").select("id,archived").eq("id", a.hospital_id).maybeSingle();
      if (hospital.error || !hospital.data || hospital.data.archived) {
        return { content: [{ type: "text", text: "Hospital ativo não encontrado." }], isError: true };
      }
    }
    const patch: Record<string, string | number | boolean | null> = {};
    if (a.hospital_id !== undefined) patch["hospital_id"] = a.hospital_id;
    if (a.name !== undefined) patch["name"] = a.name;
    if (a.base_amount !== undefined) patch["base_amount"] = a.base_amount;
    if (a.has_variable !== undefined) patch["has_variable"] = a.has_variable;
    if (a.hours !== undefined) patch["hours"] = a.hours;
    if (a.start_time !== undefined) patch["start_time"] = a.start_time;
    if (a.archived !== undefined) patch["archived"] = a.archived;
    if (!Object.keys(patch).length) return { content: [{ type: "text", text: "Nada para alterar." }], isError: true };

    const { data, error } = await db.from("shift_types").update(patch).eq("id", a.id).select("id");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data?.length) return { content: [{ type: "text", text: "Tipo de plantão não encontrado." }], isError: true };
    return { content: [{ type: "text", text: "Tipo de plantão atualizado." }], structuredContent: { id: a.id } };
  },
});
