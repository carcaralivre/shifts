import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_FINANCIAL_PREFERENCE, financialPreferenceKey, parseFinancialPreference, type AgendaView } from "@/lib/agenda-preferences";

export function useFinancialPreference(view: AgendaView) {
  const [preference, setPreference] = useState({ ...DEFAULT_FINANCIAL_PREFERENCE });
  const [storageKey, setStorageKey] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session) return;
      const key = financialPreferenceKey(data.session.user.id);
      let stored = null;
      try { stored = localStorage.getItem(key); } catch { /* Keep in-memory preferences. */ }
      setPreference(parseFinancialPreference(stored));
      setStorageKey(key);
    });
    return () => { active = false; };
  }, []);

  function toggleFinancialOpen() {
    const next = { ...preference, [view]: !preference[view] };
    setPreference(next);
    if (storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep in-memory preferences. */ }
    }
  }
  return { financialOpen: preference[view], toggleFinancialOpen };
}