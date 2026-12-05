import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_hospitals_and_shift_types",
  title: "Listar hospitais e tipos de plantão",
  description: "Lista os hospitais ativos e os tipos de plantão (com valor base e duração) do médico conectado.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = supabaseForUser(ctx);
    const [h, t] = await Promise.all([
      db.from("hospitals").select("id,name").eq("archived", false).order("name"),
      db.from("shift_types").select("id,hospital_id,name,base_amount,hours").eq("archived", false).order("name"),
    ]);
    const error = h.error ?? t.error;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const hospitals = (h.data ?? []).map((x) => ({ id: x.id, name: x.name }));
    const shiftTypes = (t.data ?? []).map((x) => ({ id: x.id, hospital_id: x.hospital_id, name: x.name, base_amount: Number(x.base_amount), hours: x.hours == null ? null : Number(x.hours) }));
    return { content: [{ type: "text", text: JSON.stringify({ hospitals, shiftTypes }) }], structuredContent: { hospitals, shiftTypes } };
  },
});
