"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Switches between the light and dark theme. Which icon shows is decided by
 * CSS from the <html> class, so the server render never disagrees with it.
 */
export default function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const next = document.documentElement.classList.contains("light") ? "dark" : "light";
    const w = window as Window & { __setTheme?: (t: string) => void };
    if (w.__setTheme) w.__setTheme(next);
    else {
      document.documentElement.classList.toggle("light", next === "light");
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn("theme-toggle relative w-10 h-10 rounded-full flex items-center justify-center transition-colors", className)}
      aria-label="החלפה בין ערכה בהירה לכהה"
      title="ערכה בהירה / כהה"
    >
      <Sun className="theme-icon-sun w-5 h-5" />
      <Moon className="theme-icon-moon w-5 h-5" />
    </button>
  );
}
