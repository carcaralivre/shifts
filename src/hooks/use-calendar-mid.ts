import { useLayoutEffect, type RefObject } from "react";

/**
 * Publishes the element's vertical center as `--calendar-mid`, measured in document
 * space so it stays the same screen height while the page scrolls. A viewport-fixed
 * control can then sit at the calendar's middle instead of the viewport's middle.
 */
export function useCalendarMid<T extends HTMLElement>(ref: RefObject<T | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const { top, height } = el.getBoundingClientRect();
      const center = top + window.scrollY + height / 2;
      const limit = Math.max(40, window.innerHeight - 40);
      document.documentElement.style.setProperty(
        "--calendar-mid",
        `${Math.round(Math.min(Math.max(center, 40), limit))}px`,
      );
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
