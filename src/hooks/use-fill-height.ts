import { useLayoutEffect, useRef } from "react";

/** Uses available viewport space; minHeight lets intrinsic content grow the card without clipping. */
export function useFillHeight<T extends HTMLElement>(gap: number, property: "height" | "minHeight" = "height") {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      if (!window.matchMedia("(min-width: 768px)").matches) {
        el.style[property] = "";
        return;
      }
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style[property] = `${Math.max(property === "minHeight" ? 0 : 320, Math.floor(window.innerHeight - top - gap))}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(document.body);
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [gap, property]);
  return ref;
}
