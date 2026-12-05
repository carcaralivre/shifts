import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCatalog from "./tools/list-catalog";
import listShifts from "./tools/list-shifts";
import createShift from "./tools/create-shift";
import updateShift from "./tools/update-shift";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "shift",
  title: "shift",
  version: "0.1.0",
  instructions: "Plantões médicos do usuário conectado: liste hospitais/tipos, liste plantões por período, crie e edite plantões. Datas AAAA-MM-DD, horários HH:MM em America/Sao_Paulo.",
  auth: auth.oauth.issuer({ issuer: `https://${projectRef}.supabase.co/auth/v1`, acceptedAudiences: "authenticated" }),
  tools: [listCatalog, listShifts, createShift, updateShift],
});
