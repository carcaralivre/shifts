import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { financeMonth } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "set_payment_received",
  title: "Marcar recebimento",
  description: "Marca ou desmarca o recebimento de um hospital em um mês AAAA-MM, a partir de 2026-09; não movimenta dinheiro.",
  inputSchema: {
    hospital_id: z.string().uuid(),
    month: financeMonth,
    received: z.boolean(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (a, ctx) => {
    const db = supabaseForUser(ctx);
    const hospital = await db.from("hospitals").select("id").eq("id", a.hospital_id).maybeSingle();
    if (hospital.error || !hospital.data) return { content: [{ type: "text", text: "Hospital não encontrado." }], isError: true };
    const userId = ctx.getUserId()!;
    const existing = await db.from("payments_received").select("id").eq("hospital_id", a.hospital_id).eq("month", a.month).maybeSingle();
    if (existing.error) return { content: [{ type: "text", text: existing.error.message }], isError: true };

    const result = a.received
      ? existing.data
        ? { error: null }
        : await db.from("payments_received").insert({ user_id: userId, hospital_id: a.hospital_id, month: a.month })
      : await db.from("payments_received").delete().eq("user_id", userId).eq("hospital_id", a.hospital_id).eq("month", a.month);
    if (result.error) return { content: [{ type: "text", text: result.error.message }], isError: true };
    return {
      content: [{ type: "text", text: a.received ? "Recebimento marcado." : "Recebimento desmarcado." }],
      structuredContent: { hospital_id: a.hospital_id, month: a.month, received: a.received },
    };
  },
});
