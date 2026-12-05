import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_FINANCIAL_OPEN, financialPreferenceKey, parseFinancialOpen } from "@/lib/agenda-preferences";

export function useFinancialPreference() {
  const [financialOpen, setFinancialOpen] = useState(DEFAULT_FINANCIAL_OPEN);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session) return;
      const key = financialPreferenceKey(data.session.user.id);
      let stored = null;
      try { stored = localStorage.getItem(key); } catch { /* Keep in-memory preference. */ }
      setFinancialOpen(parseFinancialOpen(stored));
      setStorageKey(key);
    });
    return () => { active = false; };
  }, []);

  function toggleFinancialOpen() {
    const next = !financialOpen;
    setFinancialOpen(next);
    if (storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep in-memory preference. */ }
    }
  }
  return { financialOpen, toggleFinancialOpen };
}
