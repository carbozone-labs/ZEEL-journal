"use client";

import { useEffect, useState } from "react";
import { Users } from "lucide-react";

export function VisitorCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const storageKey = "bjmri_visitor_counted";

    async function syncVisitorCount() {
      try {
        const alreadyCounted = sessionStorage.getItem(storageKey);
        const method = alreadyCounted ? "GET" : "POST";
        const res = await fetch("/api/visitors", { method });
        if (!res.ok) return;
        const data = (await res.json()) as { count?: number };
        if (active && typeof data.count === "number") {
          setCount(data.count);
          if (!alreadyCounted) {
            sessionStorage.setItem(storageKey, "1");
          }
        }
      } catch {
        // Keep silent if offline
      }
    }

    syncVisitorCount();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-navy-800 border border-navy-600 text-xs">
      <Users className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
      <div>
        <span className="text-slate-400 block leading-none">
          Total Visitors
        </span>
        <span className="text-sm font-bold text-white tracking-wide">
          {count !== null ? count.toLocaleString("en-IN") : "—"}
        </span>
      </div>
    </div>
  );
}
