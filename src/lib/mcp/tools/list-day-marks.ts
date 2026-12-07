import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { dateValue } from "../validation";
import { supabaseForUser } from "../supabase";

const MEANINGS = { red: "urgente", gray: "atenção" } as const;

export default defineTool({
  name: "list_day_marks",
  title: "Listar marcações de dias",
  description:
    "Lista as marcações de dias do médico conectado entre duas datas: vermelho significa dia urgente e cinza significa dia que pede atenção. Dias sem marcação não aparecem.",
  inputSchema: {
    from: dateValue.describe("Data inicial, AAAA-MM-DD."),
    to: dateValue.describe("Data final, AAAA-MM-DD."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to }, ctx) => {
    const { data, error } = await supabaseForUser(ctx)
      .from("day_marks")
      .select("mark_date,mark_type")
      .gte("mark_date", from)
      .lte("mark_date", to)
      .order("mark_date");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const marks = (data ?? []).map((row) => {
      const mark = row.mark_type === "red" ? "red" : "gray";
      return { date: row.mark_date, mark, meaning: MEANINGS[mark] };
    });
    return { content: [{ type: "text", text: JSON.stringify(marks) }], structuredContent: { marks } };
  },
});
