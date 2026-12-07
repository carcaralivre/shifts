import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { dateValue } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "set_day_mark",
  title: "Marcar um dia",
  description: "Define a marcação de uma data, independente dos plantões: red marca o dia como urgente, gray marca como atenção; mark=none remove a marcação.",
  inputSchema: {
    date: dateValue,
    mark: z.enum(["gray", "red", "none"]),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ date, mark }, ctx) => {
    const db = supabaseForUser(ctx);
    const userId = ctx.getUserId()!;
    const result = mark === "none"
      ? await db.from("day_marks").delete().eq("user_id", userId).eq("mark_date", date)
      : await db.from("day_marks").upsert({ user_id: userId, mark_date: date, mark_type: mark }, { onConflict: "user_id,mark_date" });
    if (result.error) return { content: [{ type: "text", text: result.error.message }], isError: true };
    return {
      content: [{ type: "text", text: mark === "none" ? "Marcação removida." : "Marcação salva." }],
      structuredContent: { date, mark: mark === "none" ? null : mark },
    };
  },
});
