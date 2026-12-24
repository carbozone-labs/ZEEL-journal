import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { CmsManagerClient } from "@frontend/components/admin/CmsManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  await requirePagePermission("CMS_MANAGE");

  const [
    settings,
    pageContents,
    indexingPartners,
    announcements,
    templates,
    blogs,
    faqs,
  ] = await Promise.all([
    prisma.journalSetting.findMany({ orderBy: { key: "asc" } }),
    prisma.cmsPageContent.findMany({ orderBy: { pageKey: "asc" } }),
    prisma.indexingPartner.findMany({ orderBy: { displayOrder: "asc" } }),
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.downloadTemplate.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.blogPost.findMany({ orderBy: { publishedAt: "desc" } }),
    prisma.faq.findMany({
      orderBy: [{ category: "asc" }, { displayOrder: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Website CMS, Policies &amp; Localization
        </h1>
        <p className="text-sm text-slate-600">
          Manage Journal Profile, multilingual pages/policies (EN/HI/MR),
          indexing partners, versioned templates, announcements, blogs, and FAQs.
        </p>
      </div>

      <CmsManagerClient
        settings={settings}
        pageContents={pageContents.map((p) => ({
          ...p,
          updatedAt: p.updatedAt.toISOString(),
        }))}
        indexingPartners={indexingPartners}
        announcements={announcements.map((a) => ({
          ...a,
          startsAt: a.startsAt?.toISOString() ?? null,
          endsAt: a.endsAt?.toISOString() ?? null,
        }))}
        templates={templates.map((t) => ({
          ...t,
          effectiveDate: t.effectiveDate.toISOString(),
        }))}
        blogs={blogs.map((b) => ({
          id: b.id,
          title: b.title,
          slug: b.slug,
          status: b.status,
          isPublished: b.isPublished,
          scheduledAt: b.scheduledAt ? b.scheduledAt.toISOString() : null,
          pdfUrl: b.pdfUrl,
          pdfName: b.pdfName,
        }))}
        faqs={faqs}
      />
    </div>
  );
}
