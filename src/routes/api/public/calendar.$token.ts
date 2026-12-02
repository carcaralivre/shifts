import { createFileRoute } from "@tanstack/react-router";
import { endsNextDay, resolveTimes } from "@/lib/shift-time";

function clean(value: string) { return value.replace(/[\\;,\n]/g, " "); }
export const Route = createFileRoute("/api/public/calendar/$token")({
  server: { handlers: { GET: async ({ params }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: feed } = await supabaseAdmin.from("calendar_feeds").select("user_id").eq("token", params.token).maybeSingle();
    if (!feed) return new Response("Calendário não encontrado", { status: 404 });
    const { data } = await supabaseAdmin.from("shifts").select("id,shift_date,base_amount,variable_amount,shift_period,start_time,end_time,is_pending,hospitals(name),shift_types(name,hours,start_time)").eq("user_id", feed.user_id);
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const events = (data ?? []).map((item) => {
      const date = item.shift_date.replaceAll("-", "");
      const hospital = Array.isArray(item.hospitals) ? item.hospitals[0]?.name : item.hospitals?.name;
      const typeRow = Array.isArray(item.shift_types) ? item.shift_types[0] : item.shift_types;
      const kind = typeRow?.name;
      const times = resolveTimes({ start_time: item.start_time, end_time: item.end_time, shift_period: item.shift_period === "day" || item.shift_period === "night" ? item.shift_period : null }, typeRow?.hours == null ? null : Number(typeRow.hours), typeRow?.start_time ?? null);
      let when = [`DTSTART;VALUE=DATE:${date}`];
      if (times) {
        const next = new Date(`${item.shift_date}T12:00:00Z`);
        if (endsNextDay(times)) next.setUTCDate(next.getUTCDate() + 1);
        const endDate = next.toISOString().slice(0, 10).replaceAll("-", "");
        when = [`DTSTART;TZID=America/Sao_Paulo:${date}T${times.start.replace(":", "")}00`, `DTEND;TZID=America/Sao_Paulo:${endDate}T${times.end.replace(":", "")}00`];
      }
      const period = item.shift_period === "day" ? " ☀️" : item.shift_period === "night" ? " 🌙" : "";
      return [`BEGIN:VEVENT`,`UID:${item.id}@plantoes`,`DTSTAMP:${stamp}`,...when,`SUMMARY:${clean(`${item.is_pending ? "🚨 " : ""}${hospital ?? "Hospital"} ${kind ?? "Plantão"}${period}`)}`,`DESCRIPTION:${clean(`Valor previsto: R$ ${Number(item.base_amount) + Number(item.variable_amount)}`)}`,`END:VEVENT`].join("\r\n");
    }).join("\r\n");
    const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Meus Plantoes//BR\r\nCALSCALE:GREGORIAN\r\nX-WR-TIMEZONE:America/Sao_Paulo\r\nX-WR-CALNAME:Trabalho\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1M\r\nX-PUBLISHED-TTL:PT1M\r\nBEGIN:VTIMEZONE\r\nTZID:America/Sao_Paulo\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETFROM:-0300\r\nTZOFFSETTO:-0300\r\nTZNAME:-03\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n${events}\r\nEND:VCALENDAR`;
    return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "no-cache, no-store, must-revalidate", "content-disposition": "inline; filename=plantoes.ics" } });
  } } },
});
