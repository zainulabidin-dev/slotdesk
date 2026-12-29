import { useEffect } from "react";

/**
 * Pointer-tracked 3D tilt for cards. Sets --rx/--ry custom properties that
 * the stylesheet consumes as rotateX/rotateY. Disabled for coarse pointers
 * and when the user prefers reduced motion; purely decorative.
 */
export function useTilt(selector) {
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;

    let current = null;
    const reset = () => {
      if (current) {
        current.style.removeProperty("--rx");
        current.style.removeProperty("--ry");
        current.style.removeProperty("--mx");
        current.style.removeProperty("--my");
        current = null;
      }
    };
    const onMove = (event) => {
      const el = event.target.closest?.(selector);
      if (!el) { reset(); return; }
      if (current && current !== el) reset();
      current = el;
      const rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      el.style.setProperty("--ry", `${((px - 0.5) * 10).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - py) * 8).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [selector]);
}
