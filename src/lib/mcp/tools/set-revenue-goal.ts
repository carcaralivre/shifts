import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { financeMonth } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "set_revenue_goal",
  title: "Definir meta de receita",
  description: "Define ou remove a meta de um mês AAAA-MM (mínimo 2026-09), ou a meta padrão com month=default; amount=null remove.",
  inputSchema: {
    month: z.union([z.literal("default"), financeMonth]),
    amount: z.number().nonnegative().nullable(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ month, amount }, ctx) => {
    const db = supabaseForUser(ctx);
    const userId = ctx.getUserId()!;
    const result = amount === null
      ? await db.from("revenue_goals").delete().eq("user_id", userId).eq("month", month)
      : await db.from("revenue_goals").upsert({ user_id: userId, month, amount }, { onConflict: "user_id,month" });
    if (result.error) return { content: [{ type: "text", text: result.error.message }], isError: true };
    return {
      content: [{ type: "text", text: amount === null ? "Meta removida." : "Meta salva." }],
      structuredContent: { month, amount },
    };
  },
});
