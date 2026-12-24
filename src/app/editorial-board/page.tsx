import { BoardRole } from "@prisma/client";
import { Award, ExternalLink, GraduationCap } from "lucide-react";
import { getEditorialBoardMembers } from "@backend/data/publications-data";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";
import { EditorialApplyForm } from "@frontend/components/editorial/EditorialApplyForm";

export const dynamic = "force-dynamic";

const ROLE_SECTIONS: { role: BoardRole; title: string }[] = [
  { role: BoardRole.EDITOR_IN_CHIEF, title: "Editor-in-Chief" },
  { role: BoardRole.ASSOCIATE_EDITOR, title: "Associate Editors" },
  { role: BoardRole.ADVISORY_BOARD, title: "Reviewers" },
];

export default async function EditorialBoardPage() {
  const members = await getEditorialBoardMembers();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SectionHeading
        eyebrow="Academic Governance"
        title="Editorial Board"
        subtitle="Distinguished scholars guiding peer-review integrity, multidisciplinary rigor, and ethical publishing."
      />

      {ROLE_SECTIONS.map((sec) => {
        const group = members.filter((m) => m.boardRole === sec.role);
        if (group.length === 0) return null;

        return (
          <section key={sec.role} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <Award className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold text-navy">
                {sec.title}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {group.map((member) => (
                <div
                  key={member.id}
                  className="liquid-glass-card rounded-2xl p-5 space-y-3"
                >
                  <div className="relative z-10 flex items-start gap-3">
                    <div className="w-12 h-12 rounded-full bg-navy text-gold flex items-center justify-center shrink-0 font-serif font-bold text-lg">
                      <GraduationCap className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="text-base font-serif font-bold text-navy">
                        {member.fullName}
                      </h4>
                      <p className="text-xs font-semibold text-gold-700">
                        {member.designation}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {member.institution}
                      </p>
                    </div>
                  </div>

                  {member.specialization && (
                    <p className="relative z-10 text-xs text-slate-700 bg-white/70 rounded-lg px-3 py-2 border border-slate-200">
                      <strong>Specialization:</strong> {member.specialization}
                    </p>
                  )}

                  {member.orcidOrScholarUrl && (
                    <a
                      href={member.orcidOrScholarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold text-emeraldAction hover:underline"
                    >
                      <span>ORCID / Google Scholar Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <EditorialApplyForm />
    </div>
  );
}
