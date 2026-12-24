import Link from "next/link";
import { CheckCircle2, Search, XCircle, Award, Ban } from "lucide-react";
import { prisma } from "@backend/utils/prisma";
import { deriveCertificateId } from "@backend/services/certificate";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

function resolvePaperIdFromQuery(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  const certMatch = cleaned.match(/^CERT-(\d{4})-(\d+)$/);
  if (certMatch) {
    return `JRN-${certMatch[1]}-${certMatch[2].padStart(5, "0")}`;
  }
  return cleaned;
}

export default async function VerifyCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const queryCode = code?.trim() || "";

  let certRecord = null;
  let article = null;

  if (queryCode) {
    try {
      certRecord = await prisma.certificateRecord.findFirst({
        where: {
          certificateNumber: { equals: queryCode.toUpperCase(), mode: "insensitive" },
        },
        include: {
          article: {
            include: {
              issue: { include: { volume: true } },
              authors: { orderBy: { authorOrder: "asc" } },
            },
          },
        },
      });

      if (!certRecord) {
        article = await prisma.article.findFirst({
          where: {
            paperId: {
              equals: resolvePaperIdFromQuery(queryCode),
              mode: "insensitive",
            },
          },
          include: {
            issue: { include: { volume: true } },
            authors: { orderBy: { authorOrder: "asc" } },
          },
        });
      }
    } catch {
      certRecord = null;
      article = null;
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SectionHeading
        eyebrow="Authenticity Check"
        title="Verify Publication Certificate"
        subtitle="Enter a Certificate ID (e.g., CERT-2026-00001) or Paper ID (e.g., JRN-2026-00001) to verify authenticity."
      />

      <form
        method="GET"
        className="liquid-glass rounded-2xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="code"
            defaultValue={queryCode}
            required
            placeholder="CERT-2026-00001 or JRN-2026-00001"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white/85 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
        </div>
        <button
          type="submit"
          className="liquid-btn px-6 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
        >
          Verify Now
        </button>
      </form>

      {queryCode && !certRecord && !article && (
        <div className="bg-red-50/90 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800">
          <XCircle className="w-6 h-6 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif font-bold text-base">
              No Matching Record Found
            </h3>
            <p className="text-sm mt-1">
              We could not verify <strong>{queryCode}</strong>. Please check the
              Certificate ID or Paper ID and try again.
            </p>
          </div>
        </div>
      )}

      {certRecord && certRecord.status === "REVOKED" && (
        <div
          role="alert"
          className="bg-red-50 border-2 border-red-400 rounded-2xl p-6 space-y-2 text-red-900"
        >
          <div className="flex items-center gap-2">
            <Ban className="w-6 h-6 shrink-0" />
            <h3 className="text-xl font-serif font-bold">
              CERTIFICATE REVOKED ({certRecord.certificateNumber})
            </h3>
          </div>
          <p className="text-sm">
            This certificate issued to <strong>{certRecord.recipientName}</strong>{" "}
            ({certRecord.certificateType}) was revoked on{" "}
            <strong>
              {certRecord.revokedAt?.toISOString().slice(0, 10) ?? "—"}
            </strong>
            .
          </p>
          {certRecord.revokedReason && (
            <p className="text-sm bg-white/70 p-3 rounded-lg border border-red-200">
              <strong>Reason:</strong> {certRecord.revokedReason}
            </p>
          )}
        </div>
      )}

      {certRecord && certRecord.status === "ACTIVE" && (
        <div className="liquid-glass rounded-2xl border border-emeraldAction-100 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-emeraldAction-700">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h3 className="text-xl font-serif font-bold">
              Verified Authentic {certRecord.certificateType} Certificate
            </h3>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white/70 rounded-xl p-4 border border-slate-200">
            <div>
              <dt className="text-xs text-slate-500">Certificate ID</dt>
              <dd className="font-mono font-bold text-navy">
                {certRecord.certificateNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Issued Date</dt>
              <dd className="text-slate-700">
                {certRecord.issuedAt.toISOString().slice(0, 10)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Recipient</dt>
              <dd className="font-semibold text-navy">
                {certRecord.recipientName} ({certRecord.recipientRole})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Institution</dt>
              <dd className="text-slate-700">{certRecord.institution}</dd>
            </div>
            {certRecord.article && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Published Article</dt>
                <dd className="font-semibold text-navy">
                  {certRecord.article.paperId} — {certRecord.article.title}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {article && (
        <div className="liquid-glass rounded-2xl border border-emeraldAction-100 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-emeraldAction-700">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h3 className="text-xl font-serif font-bold">
              Verified Authentic Publication
            </h3>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white/70 rounded-xl p-4 border border-slate-200">
            <div>
              <dt className="text-xs text-slate-500">Certificate ID</dt>
              <dd className="font-mono font-bold text-navy">
                {deriveCertificateId(article.paperId)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Paper ID / Reg. ID</dt>
              <dd className="font-mono font-bold text-navy">
                {article.paperId} / {article.registrationId}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Article Title</dt>
              <dd className="font-semibold text-navy">{article.title}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Authors</dt>
              <dd className="text-slate-700">
                {article.authors.map((a) => a.fullName).join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Issue</dt>
              <dd className="text-slate-700">
                Vol. {article.issue.volume.volumeNumber}, Issue{" "}
                {article.issue.issueNumber} ({article.issue.periodLabel})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Published Date</dt>
              <dd className="text-slate-700">
                {article.publishedAt.toISOString().slice(0, 10)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={`/article/${encodeURIComponent(article.paperId)}`}
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy text-white text-xs font-semibold hover:bg-navy-600"
            >
              <span>View Published Article</span>
            </Link>
            <a
              href={`/api/articles/${encodeURIComponent(article.id)}/certificate?authorOrder=1`}
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emeraldAction text-white text-xs font-semibold hover:bg-emeraldAction-700"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Download Certificate</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
