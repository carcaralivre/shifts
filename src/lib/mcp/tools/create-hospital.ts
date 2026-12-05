import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { hospitalColor } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_hospital",
  title: "Criar hospital",
  description: "Cria um hospital para o médico conectado, com cor e regra de pagamento.",
  inputSchema: {
    name: z.string().trim().min(1).max(100),
    color: hospitalColor.default("emerald").describe("Cor da agenda; opções: emerald, sage, olive, teal, blue, gray, gold, cocoa, rose ou plum."),
    payment_day: z.number().int().min(1).max(31).default(10).describe("Dia do mês do pagamento."),
    payment_delay: z.number().int().min(0).max(2).default(1).describe("Defasagem em meses: 0, 1 ou 2."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (a, ctx) => {
    const { data, error } = await supabaseForUser(ctx).from("hospitals").insert({
      user_id: ctx.getUserId()!,
      name: a.name,
      color: a.color,
      payment_day: a.payment_day,
      payment_delay: a.payment_delay,
    }).select("id").single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: `Hospital criado (id ${data.id}).` }], structuredContent: { id: data.id } };
  },
});
