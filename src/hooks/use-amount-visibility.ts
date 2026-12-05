import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_AMOUNTS_VISIBILITY,
  amountsVisibilityKey,
  nextAmountsVisibility,
  parseAmountsVisibility,
  type AmountsVisibility,
} from "@/lib/amount-visibility";

export function useAmountVisibility() {
  const [visibility, setVisibility] = useState<AmountsVisibility>(DEFAULT_AMOUNTS_VISIBILITY);
  const [storageKey, setStorageKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session) return;
      const key = amountsVisibilityKey(data.session.user.id);
      let stored = null;
      try { stored = localStorage.getItem(key); } catch { /* Keep in-memory visibility. */ }
      setVisibility(parseAmountsVisibility(stored));
      setStorageKey(key);
    });
    return () => { active = false; };
  }, []);

  function toggleAmountsVisibility() {
    const next = nextAmountsVisibility(visibility);
    setVisibility(next);
    if (storageKey) {
      try { localStorage.setItem(storageKey, next); } catch { /* Keep in-memory visibility. */ }
    }
  }

  return { amountsHidden: visibility === "hidden", toggleAmountsVisibility };
}
