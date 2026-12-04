"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Renders children only after the page has loaded and the browser is idle, so
 * heavy decorative effects never compete with the hero text / LCP. Skipped
 * entirely for prefers-reduced-motion and Save-Data users.
 */
export default function IdleMount({ children }: { children: ReactNode }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData) return;

    let idleId: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let scheduled = false;

    const reveal = () => {
      if (!reduce.matches) setShow(true);
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(reveal, { timeout: 2000 });
      } else {
        timer = setTimeout(reveal, 300);
      }
    };

    // Wait for load (or 3.5s at most), then for an idle slot.
    let loadTimer: ReturnType<typeof setTimeout> | null = null;
    if (document.readyState === "complete") {
      timer = setTimeout(schedule, 50);
    } else {
      window.addEventListener("load", schedule, { once: true });
      loadTimer = setTimeout(schedule, 3500);
    }

    const onReduceChange = () => {
      if (reduce.matches) setShow(false);
    };
    reduce.addEventListener("change", onReduceChange);

    return () => {
      window.removeEventListener("load", schedule);
      reduce.removeEventListener("change", onReduceChange);
      if (idleId !== null && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timer) clearTimeout(timer);
      if (loadTimer) clearTimeout(loadTimer);
    };
  }, []);

  return show ? <>{children}</> : null;
}
