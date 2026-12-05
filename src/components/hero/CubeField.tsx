"use client";

import { useEffect, useRef, useState } from "react";
import { CubeEngine, type CubeTier } from "./cubeEngine";

function pickTier(): CubeTier {
  const w = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const small = w < 768;
  const weak = cores <= 4 || memory <= 4;

  if (small) {
    return { maxCubes: weak ? 360 : 520, targetCols: weak ? 9 : 10, dpr: 1, antialias: false, touch: true, maxFps: 30 };
  }
  if (w < 1200 || weak) {
    return { maxCubes: weak ? 1000 : 1400, targetCols: weak ? 20 : 24, dpr: touch ? 1.25 : 1.5, antialias: !touch, touch, maxFps: touch ? 30 : 0 };
  }
  return { maxCubes: 2200, targetCols: 32, dpr: 1.5, antialias: true, touch };
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

/**
 * Animated 3D cube floor behind the hero. Client-only, loaded lazily by Hero.tsx.
 * Renders nothing visible until the first WebGL frame, so the static .grid-bg
 * underneath remains the fallback (reduced motion, no WebGL, errors).
 */
/** Tells the page loader (Preloader) the hero is ready, or that there is nothing to wait for. */
function signalReady() {
  const w = window as Window & { __cubeReady?: boolean };
  if (w.__cubeReady) return;
  w.__cubeReady = true;
  window.dispatchEvent(new Event("cube-ready"));
}

export default function CubeField() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !webglAvailable()) {
      signalReady();
      return;
    }
    let engine: CubeEngine | null = null;
    try {
      engine = new CubeEngine(host, pickTier(), () => {
        setReady(true);
        signalReady();
      });
    } catch {
      engine = null;
      signalReady();
    }
    const syncTheme = () => engine?.setTheme(document.documentElement.classList.contains("light"));
    syncTheme();
    window.addEventListener("themechange", syncTheme);
    return () => {
      window.removeEventListener("themechange", syncTheme);
      engine?.dispose();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-x-0 top-0 h-full max-h-[100vh] pointer-events-none overflow-hidden transition-opacity duration-1000 ${
        ready ? "opacity-100" : "opacity-0"
      }`}
    >
      <div ref={hostRef} className="cube-host absolute inset-0" />
      {/* Readability: soften the field behind the text column and fade the edges into the page. */}
      <div
        className="absolute inset-0 hidden lg:block"
        style={{
          background:
            "radial-gradient(ellipse 42% 58% at 76% 50%, rgba(var(--page-rgb),0.62) 0%, rgba(var(--page-rgb),0.3) 60%, rgba(var(--page-rgb),0) 100%)",
        }}
      />
      <div
        className="absolute inset-0 lg:hidden"
        style={{
          background:
            "radial-gradient(ellipse 90% 55% at 60% 58%, rgba(var(--page-rgb),0.48) 0%, rgba(var(--page-rgb),0.3) 70%, rgba(var(--page-rgb),0.18) 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(var(--page-rgb),0.85) 0%, rgba(var(--page-rgb),0) 16%, rgba(var(--page-rgb),0) 72%, rgba(var(--page-rgb),1) 100%)",
        }}
      />
    </div>
  );
}
