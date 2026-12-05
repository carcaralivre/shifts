import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "delete_shift",
  title: "Excluir plantão",
  description: "Exclui permanentemente um plantão do médico conectado; use o ID obtido em list_shifts.",
  inputSchema: { id: z.string().uuid().describe("ID do plantão a excluir.") },
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const { data, error } = await supabaseForUser(ctx).from("shifts").delete().eq("id", id).select("id");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data?.length) return { content: [{ type: "text", text: "Plantão não encontrado." }], isError: true };
    return { content: [{ type: "text", text: "Plantão excluído." }], structuredContent: { id } };
  },
});
