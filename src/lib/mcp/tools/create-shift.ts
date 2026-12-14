import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { resolveTimes, PERIOD_KEYS } from "@/lib/shift-time";
import { supabaseForUser } from "../supabase";

const time = z.string().regex(/^\d{2}:\d{2}$/);
export default defineTool({
  name: "create_shift",
  title: "Criar plantão",
  description: "Cria um plantão para o médico conectado. Use list_hospitals_and_shift_types para obter os IDs; valor base e horários seguem o tipo quando omitidos.",
  inputSchema: {
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Data do plantão, AAAA-MM-DD."),
    shift_type_id: z.string().uuid().describe("ID do tipo de plantão (define o hospital)."),
    period: z.enum(PERIOD_KEYS).describe("Período obrigatório: morning (🌅 Manhã 07–13), day (☀️ Diurno), afternoon (🌇 Tarde 13–19), cinderella (👠 Cinderela 19–00) ou night (🌙 Noturno)."),
    start_time: time.optional().describe("Início HH:MM (São Paulo)."),
    end_time: time.optional().describe("Fim HH:MM (São Paulo)."),
    base_amount: z.number().nonnegative().optional().describe("Valor base; padrão do tipo."),
    variable_amount: z.number().nonnegative().optional().describe("Produção variável disponível em qualquer plantão; zero quando omitida."),
    notes: z.string().max(500).optional(),
    pending: z.boolean().optional().describe("Marcar como pendente (🚨)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (a, ctx) => {
    const db = supabaseForUser(ctx);
    const type = await db.from("shift_types").select("id,hospital_id,base_amount,hours,start_time").eq("id", a.shift_type_id).maybeSingle();
    if (type.error || !type.data || !type.data.hospital_id) return { content: [{ type: "text", text: "Tipo de plantão não encontrado." }], isError: true };
    const period = a.period;
    const times = resolveTimes({ start_time: a.start_time ?? null, end_time: a.end_time ?? null, shift_period: period }, type.data.hours == null ? null : Number(type.data.hours), type.data.start_time);
    const { data, error } = await db.from("shifts").insert({
      user_id: ctx.getUserId()!, shift_date: a.date, hospital_id: type.data.hospital_id, shift_type_id: a.shift_type_id,
      base_amount: a.base_amount ?? Number(type.data.base_amount), variable_amount: a.variable_amount ?? 0, notes: a.notes ?? null,
      shift_period: period, start_time: times.start, end_time: times.end, is_pending: a.pending ?? false,
    }).select("id").single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: `Plantão criado (id ${data.id}), ${a.date} ${times.start}–${times.end}.` }], structuredContent: { id: data.id } };
  },
});
