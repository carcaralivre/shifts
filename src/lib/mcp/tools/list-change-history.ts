import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { historyRows, historyTimestamp } from "../history-validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_change_history",
  title: "Consultar histórico de alterações",
  description: "Lista alterações da conta conectada no intervalo, com antes/depois, origem e restaurações; use paginação para consultar todo o intervalo. Não inclui senhas nem links de calendário.",
  inputSchema: {
    from: historyTimestamp,
    to: historyTimestamp,
    offset: z.number().int().min(0).max(100000).default(0),
    limit: z.number().int().min(1).max(100).default(50),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to, offset, limit }, ctx) => {
    if (Date.parse(from) > Date.parse(to)) return { content: [{ type: "text", text: "O início deve ser anterior ao fim do intervalo." }], isError: true };
    const { data, error } = await supabaseForUser(ctx).from("change_history")
      .select("id,changed_at,table_name,record_id,operation,before_data,after_data,actor,oauth_client_id,restoration_id")
      .gte("changed_at", from).lte("changed_at", to).order("sequence", { ascending: false }).range(offset, offset + limit);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const rows = historyRows.parse(data ?? []);
    const changes = rows.slice(0, limit);
    const next_offset = rows.length > limit ? offset + limit : null;
    return { content: [{ type: "text", text: JSON.stringify({ changes, next_offset }) }], structuredContent: { changes, next_offset } };
  },
});