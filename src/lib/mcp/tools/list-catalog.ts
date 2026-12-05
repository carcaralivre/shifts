import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_hospitals_and_shift_types",
  title: "Listar hospitais e tipos de plantão",
  description: "Lista hospitais e tipos do médico conectado, com IDs, cores, pagamento, remuneração e duração; por padrão mostra só os ativos.",
  inputSchema: { include_archived: z.boolean().default(false).describe("Incluir hospitais e tipos arquivados.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ include_archived }, ctx) => {
    const db = supabaseForUser(ctx);
    const hospitalsQuery = db.from("hospitals").select("id,name,color,payment_day,payment_delay,archived").order("name");
    const typesQuery = db.from("shift_types").select("id,hospital_id,name,base_amount,has_variable,hours,start_time,archived").order("name");
    const [h, t] = await Promise.all([
      include_archived ? hospitalsQuery : hospitalsQuery.eq("archived", false),
      include_archived ? typesQuery : typesQuery.eq("archived", false),
    ]);
    const error = h.error ?? t.error;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const hospitals = (h.data ?? []).map((x) => ({
      id: x.id,
      name: x.name,
      color: x.color,
      payment_day: x.payment_day,
      payment_delay: x.payment_delay,
      archived: x.archived,
    }));
    const shiftTypes = (t.data ?? []).map((x) => ({
      id: x.id,
      hospital_id: x.hospital_id,
      name: x.name,
      base_amount: Number(x.base_amount),
      has_variable: x.has_variable,
      hours: x.hours == null ? null : Number(x.hours),
      start_time: x.start_time,
      archived: x.archived,
    }));
    return { content: [{ type: "text", text: JSON.stringify({ hospitals, shiftTypes }) }], structuredContent: { hospitals, shiftTypes } };
  },
});
