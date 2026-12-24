"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Mail, X } from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
  emailLog: {
    id: string;
    status: "QUEUED" | "SENT" | "FAILED";
    provider: string;
    sentAt: string | null;
    errorMessage: string | null;
  } | null;
}

export function NotificationBell({
  portal,
  variant = "light",
}: {
  portal: "author" | "staff";
  variant?: "light" | "dark";
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/notifications?portal=${portal}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        success: boolean;
        unreadCount?: number;
        notifications?: NotificationItem[];
      };
      if (data.success) {
        setUnreadCount(data.unreadCount ?? 0);
        setItems(data.notifications ?? []);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [portal]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markRead(notificationId: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal, notificationId }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal, markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        aria-label="Notifications"
        className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors ${
          variant === "dark"
            ? "bg-navy-800 text-slate-100 hover:bg-navy-600 border border-navy-600"
            : "bg-white/85 text-navy hover:bg-white border border-slate-200 shadow-sm"
        }`}
      >
        <Bell className="w-4 h-4 text-gold" aria-hidden="true" />
        <span className="hidden sm:inline">Notifications</span>
        {unreadCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-2xl z-50 overflow-hidden text-left">
          <div className="px-4 py-3 bg-navy text-white flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gold">
                Notifications
              </p>
              <p className="text-[11px] text-slate-300">
                {unreadCount} unread
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-navy-600 hover:bg-navy-500 text-[11px] font-semibold text-white"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="p-1 rounded hover:bg-navy-600 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                Loading notifications...
              </p>
            ) : items.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No notifications yet.
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 space-y-1.5 ${
                    n.isRead ? "bg-white" : "bg-amber-50/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-navy">{n.title}</p>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        title="Mark as read"
                        className="text-[11px] text-emeraldAction hover:underline inline-flex items-center gap-0.5 shrink-0"
                      >
                        <Check className="w-3 h-3" />
                        <span>Read</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {n.message}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                    <div className="flex items-center gap-2">
                      {n.emailLog && (
                        <span
                          title={n.emailLog.errorMessage || n.emailLog.status}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            n.emailLog.status === "SENT"
                              ? "bg-emeraldAction-50 text-emeraldAction-700"
                              : n.emailLog.status === "FAILED"
                              ? "bg-red-50 text-red-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Mail className="w-2.5 h-2.5" />
                          <span>Email: {n.emailLog.status}</span>
                        </span>
                      )}
                      {n.linkUrl && (
                        <Link
                          href={n.linkUrl}
                          onClick={() => setOpen(false)}
                          className="text-[11px] font-semibold text-navy hover:underline"
                        >
                          Open →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
