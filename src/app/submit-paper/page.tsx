import { getJournalConfig, getSubjectAreas } from "@backend/data/journal-data";
import { getUserSession } from "@backend/auth/user-auth";
import { prisma } from "@backend/utils/prisma";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";
import { SubmissionWizard } from "@frontend/components/submit/SubmissionWizard";

export const dynamic = "force-dynamic";

export default async function SubmitPaperPage() {
  const [config, areas, userSession] = await Promise.all([
    getJournalConfig(),
    getSubjectAreas(),
    getUserSession(),
  ]);

  let initialAuthor = undefined;
  if (userSession) {
    try {
      const profile = await prisma.authorUser.findUnique({
        where: { id: userSession.sub },
        select: {
          fullName: true,
          email: true,
          mobile: true,
          designation: true,
          institution: true,
        },
      });
      if (profile) {
        initialAuthor = {
          fullName: profile.fullName,
          email: profile.email,
          mobile: profile.mobile ?? "",
          designation: profile.designation ?? "",
          institution: profile.institution ?? "",
        };
      }
    } catch {
      initialAuthor = {
        fullName: userSession.fullName,
        email: userSession.email,
      };
    }
  }

  const researchAreaNames = areas.map((a) => a.name);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SectionHeading
        eyebrow="Online Manuscript Portal"
        title="Submit Your Research Paper"
        subtitle={`Submit original manuscripts in English, Hindi, or Marathi for ${config.currentIssueLabel}.`}
      />

      <SubmissionWizard
        researchAreas={researchAreaNames}
        editorEmail={config.contactEmail}
        initialAuthor={initialAuthor}
      />
    </div>
  );
}
