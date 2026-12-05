import { useLayoutEffect, type RefObject } from "react";

/** Publishes the element's left edge as `--panel-edge` so a viewport-fixed control can sit on that column boundary. */
export function usePanelEdge<T extends HTMLElement>(ref: RefObject<T | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const { left } = el.getBoundingClientRect();
      // A hidden panel reports 0; keep the last known boundary instead of jumping to the viewport edge.
      if (left > 0) document.documentElement.style.setProperty("--panel-edge", `${Math.round(left)}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [ref]);
}
