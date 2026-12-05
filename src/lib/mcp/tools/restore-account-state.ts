import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { historyTimestamp, restoreResult } from "../history-validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "restore_account_state",
  title: "Restaurar a conta por horário",
  description: "Após prévia e confirmação explícita do usuário, desfaz todas as alterações posteriores ao horário na própria conta, em uma operação indivisível. Reenvie target_at e latest_change_id da prévia. Se a conta mudou, faça nova prévia e confirmação. Até 2000 alterações por chamada. A restauração também fica registrada e pode ser desfeita. Não altera senhas, preferências ou links de calendário.",
  inputSchema: {
    target_at: historyTimestamp,
    expected_latest_id: z.string().uuid().nullable().describe("latest_change_id retornado pela prévia para este horário."),
    confirmed: z.literal(true).describe("Somente true após o usuário confirmar o impacto apresentado na prévia."),
  },
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  handler: async (args, ctx) => {
    const { data, error } = await supabaseForUser(ctx).rpc("restore_account_state", args);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const restored = restoreResult.parse(data);
    return { content: [{ type: "text", text: JSON.stringify(restored) }], structuredContent: { ...restored } };
  },
});