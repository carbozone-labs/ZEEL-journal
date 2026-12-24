"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Info, X } from "lucide-react";

export interface TopBannerItem {
  id: string;
  type: "info" | "success" | "warning" | "error" | "permission";
  title: string;
  message: string;
}

declare global {
  interface Window {
    __pushAdminBanner?: (item: Omit<TopBannerItem, "id">) => void;
  }
}

export function AdminTopBannerHost() {
  const [banners, setBanners] = useState<TopBannerItem[]>([]);

  useEffect(() => {
    window.__pushAdminBanner = (item) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setBanners((prev) => [{ ...item, id }, ...prev].slice(0, 4));
      setTimeout(() => {
        setBanners((prev) => prev.filter((b) => b.id !== id));
      }, 6000);
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      if (reason instanceof Event || String(reason) === "[object Event]") {
        event.preventDefault();
        window.__pushAdminBanner?.({
          type: "warning",
          title: "Background Request Notice",
          message:
            "A background resource or network event occurred. Please retry if needed.",
        });
      }
    };

    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      delete window.__pushAdminBanner;
    };
  }, []);

  if (banners.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="sticky top-0 z-50 space-y-2 mb-5 transition-all duration-300 ease-out"
    >
      {banners.map((b) => {
        const styleMap = {
          success: "bg-emeraldAction-50 border-emeraldAction text-emeraldAction-700",
          error: "bg-red-50 border-red-400 text-red-800",
          warning: "bg-amber-50 border-amber-400 text-amber-900",
          permission: "bg-gold-50 border-gold text-navy",
          info: "bg-navy-50 border-navy text-navy",
        }[b.type];

        return (
          <div
            key={b.id}
            role="alert"
            className={`animate-liquid-page-in transition-all duration-300 ease-out rounded-xl border-l-4 px-4 py-3.5 shadow-md backdrop-blur-md flex items-start justify-between gap-3 ${styleMap}`}
          >
            <div className="flex items-start gap-3">
              {b.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : b.type === "error" || b.type === "warning" ? (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              ) : b.type === "permission" ? (
                <Bell className="w-5 h-5 shrink-0 mt-0.5 text-gold-700" />
              ) : (
                <Info className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-bold">{b.title}</p>
                <p className="text-sm leading-relaxed">{b.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setBanners((prev) => prev.filter((item) => item.id !== b.id))
              }
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-black/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
