import { defineTool } from "@lovable.dev/mcp-js";
import { financeMonth } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_month_finance",
  title: "Consultar financeiro do mês",
  description: "Lista os hospitais já marcados como recebidos e as metas de um mês AAAA-MM, a partir de 2026-09.",
  inputSchema: { month: financeMonth },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ month }, ctx) => {
    const db = supabaseForUser(ctx);
    const [payments, goals] = await Promise.all([
      db.from("payments_received").select("hospital_id").eq("month", month),
      db.from("revenue_goals").select("month,amount").in("month", [month, "default"]),
    ]);
    const error = payments.error ?? goals.error;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const received_hospital_ids = [...new Set((payments.data ?? []).map((row) => row.hospital_id))];
    const monthGoal = goals.data?.find((row) => row.month === month);
    const defaultGoal = goals.data?.find((row) => row.month === "default");
    const result = {
      month,
      received_hospital_ids,
      goal: monthGoal ? Number(monthGoal.amount) : null,
      default_goal: defaultGoal ? Number(defaultGoal.amount) : null,
    };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
