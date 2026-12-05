import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { timeValue } from "../validation";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_shift_type",
  title: "Criar tipo de plantão",
  description: "Cria um tipo de plantão vinculado a um hospital ativo do médico conectado.",
  inputSchema: {
    hospital_id: z.string().uuid(),
    name: z.string().trim().min(1).max(100),
    base_amount: z.number().nonnegative(),
    has_variable: z.boolean().default(false).describe("Se o tipo costuma ter valor variável de produção."),
    hours: z.number().positive().max(48).nullable().optional().describe("Duração em horas; null ou omitido para duração não definida."),
    start_time: timeValue.nullable().optional().describe("Horário inicial padrão HH:MM; tem prioridade sobre o cálculo pela duração."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (a, ctx) => {
    const db = supabaseForUser(ctx);
    const hospital = await db.from("hospitals").select("id,archived").eq("id", a.hospital_id).maybeSingle();
    if (hospital.error || !hospital.data || hospital.data.archived) {
      return { content: [{ type: "text", text: "Hospital ativo não encontrado." }], isError: true };
    }
    const { data, error } = await db.from("shift_types").insert({
      user_id: ctx.getUserId()!,
      hospital_id: a.hospital_id,
      name: a.name,
      base_amount: a.base_amount,
      has_variable: a.has_variable,
      hours: a.hours ?? null,
      start_time: a.start_time ?? null,
    }).select("id").single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: `Tipo de plantão criado (id ${data.id}).` }], structuredContent: { id: data.id } };
  },
});
