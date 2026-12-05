import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type OAuthResult = { data: { redirect_url?: string; redirect_to?: string; client?: { name?: string } } | null; error: { message: string } | null };
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
};
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Conectar agente — Meus Plantões" },
    { name: "description", content: "Autorize um agente a gerenciar e restaurar os dados da sua agenda médica." },
    { property: "og:title", content: "Conectar agente — Meus Plantões" },
    { property: "og:description", content: "Conexão autorizada de agentes à sua agenda e histórico de alterações." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "" }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Pedido de autorização inválido.");
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/", search: { next: location.pathname + location.searchStr } });
    return { email: data.session.user.email ?? "" };
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.search).get("authorization_id") ?? "";
    const { data, error } = await oauth().getAuthorizationDetails(id);
    if (error) throw new Error("Este pedido expirou ou é inválido. Tente conectar de novo.");
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    return { clientName: data?.client?.name ?? "Um agente de IA" };
  },
  component: Consent,
  errorComponent: ({ error }) => (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <p className="max-w-sm text-sm text-muted-foreground">{error instanceof Error ? error.message : "Não foi possível carregar o pedido."}</p>
    </main>
  ),
});

function Consent() {
  const { clientName } = Route.useLoaderData();
  const { email } = Route.useRouteContext();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function decide(approve: boolean) {
    setBusy(true); setError("");
    const { data, error } = approve ? await oauth().approveAuthorization(authorization_id) : await oauth().denyAuthorization(authorization_id);
    const target = data?.redirect_url ?? data?.redirect_to;
    if (error || !target) { setBusy(false); setError("Não foi possível concluir. Tente novamente."); return; }
    window.location.href = target;
  }
  const user = email.split("@")[0];
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6">
        <h1 className="font-display text-xl font-semibold">Conectar {clientName} aos seus plantões</h1>
        <p className="mt-2 text-sm text-muted-foreground">Conectado como <strong>{user}</strong>. {clientName} poderá gerenciar seus plantões, hospitais, tipos, recebimentos, metas e marcações, inclusive excluir plantões, consultar alterações e restaurar um horário anterior após sua confirmação.</p>
        {error && <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <div className="mt-6 flex flex-col gap-2">
          <Button className="h-11" disabled={busy} onClick={() => decide(true)}>{busy && <Loader2 className="animate-spin" strokeWidth={1.5} />}Permitir</Button>
          <Button className="h-11" variant="outline" disabled={busy} onClick={() => decide(false)}>Cancelar conexão</Button>
        </div>
      </div>
    </main>
  );
}
