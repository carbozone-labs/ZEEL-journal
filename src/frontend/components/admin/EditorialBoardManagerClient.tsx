"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";

interface BoardMemberItem {
  id: string;
  fullName: string;
  boardRole: string;
  designation: string;
  institution: string;
  displayOrder: number;
  isActive: boolean;
}

interface ApplicationItem {
  id: string;
  fullName: string;
  email: string;
  designation: string;
  institution: string;
  specialization: string;
  message: string;
  status: string;
  createdAt: string;
}

export function EditorialBoardManagerClient({
  members,
  applications,
}: {
  members: BoardMemberItem[];
  applications: ApplicationItem[];
}) {
  const router = useRouter();
  // Approved/rejected applications stay in the database but leave this list.
  const pending = applications.filter((a) => a.status === "PENDING");
  const [roleByApp, setRoleByApp] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleApplication(
    applicationId: string,
    action: "APPROVE_APPLICATION" | "REJECT_APPLICATION"
  ) {
    setBusyId(applicationId);
    setMessage(null);
    const res = await fetch("/api/admin/editorial-board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        applicationId,
        boardRole: roleByApp[applicationId] || "ASSOCIATE_EDITOR",
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setMessage(
      data.success
        ? action === "APPROVE_APPLICATION"
          ? "Applicant approved and added to Editorial Board."
          : "Application marked as rejected."
        : data.message
    );
    router.refresh();
  }

  const emptyMember = {
    fullName: "",
    boardRole: "ASSOCIATE_EDITOR",
    designation: "",
    institution: "",
    specialization: "",
  };
  const [newMember, setNewMember] = useState(emptyMember);

  async function sendMemberAction(payload: object, done: string) {
    setMessage(null);
    try {
      const res = await fetch("/api/admin/editorial-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setMessage(data.success ? done : data.message);
      router.refresh();
      return Boolean(data.success);
    } catch {
      setMessage("Request failed. Please try again.");
      return false;
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("new");
    const ok = await sendMemberAction(
      { action: "ADD_MEMBER", ...newMember },
      `${newMember.fullName} added to the board.`
    );
    if (ok) setNewMember(emptyMember);
    setBusyId(null);
  }

  async function deleteMember(memberId: string, name: string) {
    if (!window.confirm(`Delete ${name} from the Editorial Board?`)) return;
    setBusyId(memberId);
    await sendMemberAction({ action: "DELETE_MEMBER", memberId }, `${name} deleted.`);
    setBusyId(null);
  }

  async function toggleMember(memberId: string) {
    setBusyId(memberId);
    await fetch("/api/admin/editorial-board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_ACTIVE", memberId }),
    });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-serif font-bold text-navy">
          Incoming Editorial Board Applications ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
            No pending applications.
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((app) => (
              <div
                key={app.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <h3 className="font-serif font-bold text-navy">
                      {app.fullName} — {app.designation}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {app.institution} | {app.email} | {app.specialization}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 h-fit rounded-full text-xs font-bold bg-surface border border-slate-200 text-navy">
                    {app.status}
                  </span>
                </div>
                <p className="text-xs text-slate-700">{app.message}</p>

                {app.status === "PENDING" && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <select
                      value={roleByApp[app.id] || "ASSOCIATE_EDITOR"}
                      onChange={(e) =>
                        setRoleByApp({ ...roleByApp, [app.id]: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="ASSOCIATE_EDITOR">ASSOCIATE_EDITOR</option>
                      <option value="ADVISORY_BOARD">ADVISORY_BOARD</option>
                      <option value="EDITOR_IN_CHIEF">EDITOR_IN_CHIEF</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() =>
                        handleApplication(app.id, "APPROVE_APPLICATION")
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve &amp; Add to Board</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() =>
                        handleApplication(app.id, "REJECT_APPLICATION")
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-serif font-bold text-navy">Add Board Member</h2>
        <form
          onSubmit={addMember}
          className="bg-white rounded-xl border border-slate-200 p-5 grid gap-3 sm:grid-cols-2 text-sm"
        >
          {(
            [
              ["fullName", "Full name *"],
              ["designation", "Designation *"],
              ["institution", "Institution *"],
              ["specialization", "Specialization"],
            ] as const
          ).map(([key, label]) => (
            <input
              key={key}
              aria-label={label}
              placeholder={label}
              required={key !== "specialization"}
              value={newMember[key]}
              onChange={(e) => setNewMember({ ...newMember, [key]: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          ))}
          <select
            aria-label="Board role"
            value={newMember.boardRole}
            onChange={(e) => setNewMember({ ...newMember, boardRole: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option value="EDITOR_IN_CHIEF">Editor-in-Chief</option>
            <option value="ASSOCIATE_EDITOR">Associate Editor</option>
            <option value="ADVISORY_BOARD">Advisory Board</option>
          </select>
          <button
            type="submit"
            disabled={busyId === "new"}
            className="rounded-lg bg-emeraldAction text-white font-semibold px-4 py-2"
          >
            {busyId === "new" ? "Adding..." : "Add Member"}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-serif font-bold text-navy">
          Active Editorial Board Members ({members.length})
        </h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
          {members.map((m) => (
            <div
              key={m.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-bold text-navy text-sm">{m.fullName}</p>
                <p className="text-slate-600">
                  {m.boardRole} • {m.designation}, {m.institution}
                </p>
              </div>
              <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyId === m.id}
                onClick={() => toggleMember(m.id)}
                className={`px-3 py-1 rounded-full font-semibold ${
                  m.isActive
                    ? "bg-emeraldAction-50 text-emeraldAction-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {m.isActive ? "Active" : "Hidden"}
              </button>
              <button
                type="button"
                disabled={busyId === m.id}
                onClick={() => deleteMember(m.id, m.fullName)}
                className="px-3 py-1 rounded-full font-semibold border border-red-300 text-red-700"
              >
                Delete
              </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
