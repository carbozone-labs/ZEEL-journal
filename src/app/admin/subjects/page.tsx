import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { SubjectsManagerClient } from "@frontend/components/admin/SubjectsManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminSubjectsPage() {
  await requirePagePermission("SUBJECTS_MANAGE");

  const subjects = await prisma.subjectArea.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Subject Areas &amp; Disciplines
        </h1>
        <p className="text-sm text-slate-600">
          Manage academic disciplines displayed on the homepage and submission
          wizard.
        </p>
      </div>

      <SubjectsManagerClient subjects={subjects} />
    </div>
  );
}
