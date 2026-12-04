"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { recordPageView } from "@/lib/visit-context";

export default function VisitTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname && !pathname.startsWith("/admin") && !pathname.startsWith("/portal") && !pathname.startsWith("/d/")) recordPageView(pathname);
  }, [pathname]);
  return null;
}
