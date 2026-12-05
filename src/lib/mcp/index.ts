import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCatalog from "./tools/list-catalog";
import listShifts from "./tools/list-shifts";
import createShift from "./tools/create-shift";
import updateShift from "./tools/update-shift";
import deleteShift from "./tools/delete-shift";
import createHospital from "./tools/create-hospital";
import updateHospital from "./tools/update-hospital";
import createShiftType from "./tools/create-shift-type";
import updateShiftType from "./tools/update-shift-type";
import getMonthFinance from "./tools/get-month-finance";
import setPaymentReceived from "./tools/set-payment-received";
import setRevenueGoal from "./tools/set-revenue-goal";
import setDayMark from "./tools/set-day-mark";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "shift",
  title: "shift",
  version: "0.1.0",
  instructions: "Gerencie a agenda do médico conectado: hospitais, tipos e plantões, incluindo exclusão de plantões; consulte e atualize recebimentos, metas e marcações de dias. Arquivar hospitais/tipos preserva o histórico. Datas AAAA-MM-DD, meses AAAA-MM e horários HH:MM em America/Sao_Paulo; o financeiro começa em 2026-09.",
  auth: auth.oauth.issuer({ issuer: `https://${projectRef}.supabase.co/auth/v1`, acceptedAudiences: "authenticated" }),
  tools: [
    listCatalog,
    listShifts,
    createShift,
    updateShift,
    deleteShift,
    createHospital,
    updateHospital,
    createShiftType,
    updateShiftType,
    getMonthFinance,
    setPaymentReceived,
    setRevenueGoal,
    setDayMark,
  ],
});
