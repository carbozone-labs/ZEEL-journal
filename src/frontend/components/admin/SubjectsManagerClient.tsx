"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
}

export function SubjectsManagerClient({
  subjects,
}: {
  subjects: SubjectItem[];
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    displayOrder: "1",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createSubject(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        displayOrder: Number(form.displayOrder),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.success) {
      setMessage(data.message || "Failed to add subject.");
      return;
    }
    setForm({ name: "", code: "", description: "", displayOrder: "1" });
    setMessage(`Added subject area "${data.subject.name}".`);
    router.refresh();
  }

  async function toggleActive(id: string, current: boolean) {
    setBusy(true);
    await fetch("/api/admin/subjects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !current }),
    });
    setBusy(false);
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
        onSubmit={createSubject}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
      >
        <h2 className="text-base font-serif font-bold text-navy flex items-center gap-2">
          <Plus className="w-4 h-4 text-emeraldAction" />
          <span>Add Subject Area</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Discipline Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Code (e.g., AI-ML)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Order"
            value={form.displayOrder}
            onChange={(e) =>
              setForm({ ...form, displayOrder: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <input
          type="text"
          required
          placeholder="Short description..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
        >
          Add Discipline
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
        {subjects.map((s) => (
          <div
            key={s.id}
            className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div>
              <p className="font-bold text-navy text-sm">
                {s.displayOrder}. {s.name}{" "}
                <span className="font-mono text-gold-700">({s.code})</span>
              </p>
              <p className="text-slate-600">{s.description}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => toggleActive(s.id, s.isActive)}
              className={`px-3 py-1 rounded-full font-semibold ${
                s.isActive
                  ? "bg-emeraldAction-50 text-emeraldAction-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {s.isActive ? "Active" : "Inactive"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
