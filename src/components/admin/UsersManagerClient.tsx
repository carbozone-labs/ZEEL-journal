"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, ShieldAlert } from "lucide-react";

const ROLES = [
  "SUPER_ADMIN",
  "EDITOR_IN_CHIEF",
  "EDITOR",
  "REVIEWER",
  "FINANCE",
  "PUBLICATION",
  "CONTENT",
] as const;

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: string;
  specialization: string | null;
  institution: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
}

export function UsersManagerClient({ users }: { users: UserRow[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "REVIEWER",
    specialization: "",
    institution: "",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showDeactivated, setShowDeactivated] = useState(false);
  const deactivatedCount = users.filter((u) => !u.isActive).length;
  const visibleUsers = showDeactivated ? users : users.filter((u) => u.isActive);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.success) {
      setMessage(data.message || "Failed to create user.");
      return;
    }
    setForm({
      fullName: "",
      email: "",
      password: "",
      role: "REVIEWER",
      specialization: "",
      institution: "",
    });
    setMessage(`Created ${data.user.email} (${data.user.role}).`);
    router.refresh();
  }

  async function updateUser(
    userId: string,
    patch: { role?: string; isActive?: boolean }
  ) {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    const data = await res.json();
    setBusy(false);
    setMessage(data.success ? "User updated & audited." : data.message);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <form
        onSubmit={createUser}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <h2 className="text-base font-serif font-bold text-navy flex items-center gap-2">
          <Plus className="w-4 h-4 text-emeraldAction" />
          <span>Create Staff / Reviewer Account</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Initial Password (min 8 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Specialization (Optional)"
            value={form.specialization}
            onChange={(e) =>
              setForm({ ...form, specialization: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Institution (Optional)"
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
        >
          Create Account
        </button>
      </form>

      {deactivatedCount > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing {visibleUsers.length} of {users.length} accounts
            {!showDeactivated && ` (${deactivatedCount} deactivated hidden)`}
          </span>
          <button
            type="button"
            onClick={() => setShowDeactivated((v) => !v)}
            className="font-semibold text-navy underline"
          >
            {showDeactivated ? "Hide deactivated" : "Show deactivated"}
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-surface text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Last Login</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleUsers.map((u) => (
              <tr key={u.id} className="hover:bg-surface">
                <td className="px-5 py-3">
                  <div className="font-semibold text-navy">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td className="px-5 py-3">
                  <select
                    value={u.role}
                    disabled={busy}
                    onChange={(e) =>
                      updateUser(u.id, { role: e.target.value })
                    }
                    className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-5 py-3 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      u.isActive
                        ? "bg-emeraldAction-50 text-emeraldAction-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {u.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="px-5 py-3 text-xs text-slate-500">
                  {u.lastLoginAt ? u.lastLoginAt.slice(0, 10) : "Never"}
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      updateUser(u.id, { isActive: !u.isActive })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>{u.isActive ? "Deactivate" : "Reactivate"}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
