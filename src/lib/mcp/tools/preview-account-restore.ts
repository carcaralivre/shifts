import { defineTool } from "@lovable.dev/mcp-js";
import { historyTimestamp, restorePreview } from "../history-validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "preview_account_restore",
  title: "Conferir restauração por horário",
  description: "Confere quantas alterações seriam desfeitas para voltar ao horário indicado. Abrange toda a agenda, hospitais, tipos, recebimentos, metas e marcações da conta. Explique o impacto e peça confirmação antes de restore_account_state. Horários anteriores ao início do registro ou futuros são recusados.",
  inputSchema: { target_at: historyTimestamp },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ target_at }, ctx) => {
    const { data, error } = await supabaseForUser(ctx).rpc("preview_account_restore", { target_at });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const preview = restorePreview.parse(data);
    return { content: [{ type: "text", text: JSON.stringify(preview) }], structuredContent: { ...preview } };
  },
});