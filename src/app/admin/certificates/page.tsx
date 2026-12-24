import { Award } from "lucide-react";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { deriveCertificateId } from "@backend/services/certificate";
import { CertificatesManagerClient } from "@frontend/components/admin/CertificatesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminCertificatesPage() {
  await requirePagePermission("CERTIFICATES_MANAGE");

  const [records, articles] = await Promise.all([
    prisma.certificateRecord.findMany({
      orderBy: { issuedAt: "desc" },
      take: 100,
      include: { article: { select: { paperId: true } } },
    }),
    prisma.article.findMany({
      orderBy: { publishedAt: "desc" },
      take: 30,
      include: {
        authors: { orderBy: { authorOrder: "asc" } },
      },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Certificate Registry &amp; Revocation
        </h1>
        <p className="text-sm text-slate-600">
          Issue Author, Reviewer, and Editorial Board certificates with
          sequential CERT-YYYY-NNNNN IDs, or revoke/reissue records.
        </p>
      </div>

      <CertificatesManagerClient
        records={records.map((r) => ({
          id: r.id,
          certificateNumber: r.certificateNumber,
          certificateType: r.certificateType,
          recipientName: r.recipientName,
          recipientRole: r.recipientRole,
          institution: r.institution,
          paperId: r.article?.paperId ?? null,
          status: r.status,
          revokedReason: r.revokedReason,
          issuedAt: r.issuedAt.toISOString(),
        }))}
      />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-serif font-bold text-navy text-sm">
          Quick Generate Author Publication Certificates
        </div>
        <table className="w-full text-xs text-left">
          <tbody className="divide-y divide-slate-200">
            {articles.map((art) => (
              <tr key={art.id} className="hover:bg-surface">
                <td className="px-4 py-3 font-mono font-bold text-navy">
                  {deriveCertificateId(art.paperId)} ({art.paperId})
                </td>
                <td className="px-4 py-3 max-w-xs truncate">{art.title}</td>
                <td className="px-4 py-3 flex flex-wrap gap-1.5">
                  {art.authors.map((au) => (
                    <a
                      key={au.id}
                      href={`/api/admin/articles/${encodeURIComponent(art.id)}/certificate?authorOrder=${au.authorOrder}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gold-50 border border-gold-100 text-navy font-semibold hover:bg-gold hover:text-white"
                    >
                      <Award className="w-3 h-3" />
                      <span>
                        {au.authorOrder}. {au.fullName}
                      </span>
                    </a>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
