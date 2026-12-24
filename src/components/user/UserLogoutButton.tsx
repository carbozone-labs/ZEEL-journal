"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function UserLogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/user/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white/85 hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-navy text-xs font-semibold"
    >
      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Sign Out</span>
    </button>
  );
}
