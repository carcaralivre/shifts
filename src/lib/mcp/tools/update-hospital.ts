import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { hospitalColor } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "update_hospital",
  title: "Editar ou arquivar hospital",
  description: "Edita nome, cor ou pagamento de um hospital. Arquivar também arquiva seus tipos e preserva todos os plantões; desarquivar não reativa os tipos automaticamente.",
  inputSchema: {
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(100).optional(),
    color: hospitalColor.optional(),
    payment_day: z.number().int().min(1).max(31).optional(),
    payment_delay: z.number().int().min(0).max(2).optional(),
    archived: z.boolean().optional().describe("true arquiva sem apagar o histórico; false desarquiva só o hospital."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (a, ctx) => {
    const patch: Record<string, string | number | boolean> = {};
    if (a.name !== undefined) patch["name"] = a.name;
    if (a.color !== undefined) patch["color"] = a.color;
    if (a.payment_day !== undefined) patch["payment_day"] = a.payment_day;
    if (a.payment_delay !== undefined) patch["payment_delay"] = a.payment_delay;
    if (a.archived !== undefined) patch["archived"] = a.archived;
    if (!Object.keys(patch).length) return { content: [{ type: "text", text: "Nada para alterar." }], isError: true };

    const db = supabaseForUser(ctx);
    if (a.archived === true) {
      const types = await db.from("shift_types").update({ archived: true }).eq("hospital_id", a.id);
      if (types.error) return { content: [{ type: "text", text: types.error.message }], isError: true };
    }
    const { data, error } = await db.from("hospitals").update(patch).eq("id", a.id).select("id");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data?.length) return { content: [{ type: "text", text: "Hospital não encontrado." }], isError: true };
    return { content: [{ type: "text", text: "Hospital atualizado." }], structuredContent: { id: a.id, archived: a.archived ?? null } };
  },
});
