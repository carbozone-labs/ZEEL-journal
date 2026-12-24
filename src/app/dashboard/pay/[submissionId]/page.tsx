import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { getJournalConfig } from "@backend/data/journal-data";
import { AuthorPaymentClient } from "@frontend/components/user/AuthorPaymentClient";

export const dynamic = "force-dynamic";

export default async function AuthorPaymentPage({
  params,
}: {
  params: Promise<{ submissionId: string }>;
}) {
  const session = await getUserSession();
  if (!session) redirect("/login");

  const { submissionId } = await params;

  const [config, submission] = await Promise.all([
    getJournalConfig(),
    prisma.submission.findFirst({
      where: { id: submissionId, authorUserId: session.sub },
      include: { payment: true },
    }),
  ]);

  if (!submission) notFound();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link
        href="/dashboard"
        className="liquid-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 text-sm font-semibold text-navy hover:text-gold-600"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to My Dashboard</span>
      </Link>

      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-navy">
          Paper Processing Charge (APC) Payment
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Complete your APC payment for accepted manuscript{" "}
          <strong>{submission.paperId}</strong>.
        </p>
      </div>

      {submission.payment?.paymentStatus === "VERIFIED" ? (
        <div className="liquid-glass rounded-2xl border border-emeraldAction-100 p-8 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emeraldAction mx-auto" />
          <h2 className="text-xl font-serif font-bold text-navy">
            Payment Already Verified
          </h2>
          <p className="text-sm text-slate-600">
            Reference:{" "}
            <strong className="font-mono">
              {submission.payment.transactionRef ?? "Verified"}
            </strong>{" "}
            ({submission.payment.currency}{" "}
            {submission.payment.amount.toString()}). Your paper is queued for
            final publication.
          </p>
        </div>
      ) : submission.status !== "ACCEPTED" ? (
        <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600">
          APC payment is unlocked once your manuscript status becomes{" "}
          <strong>ACCEPTED</strong>. Current status:{" "}
          <strong>{submission.status}</strong>.
        </div>
      ) : (
        <AuthorPaymentClient
          submission={{
            id: submission.id,
            paperId: submission.paperId,
            registrationId: submission.registrationId,
            title: submission.title,
            country: submission.country,
          }}
          existingPayment={
            submission.payment
              ? {
                  currency: submission.payment.currency,
                  amount: submission.payment.amount.toString(),
                  paymentMethod: submission.payment.paymentMethod,
                  transactionRef: submission.payment.transactionRef,
                  paymentStatus: submission.payment.paymentStatus,
                  receiptNotes: submission.payment.receiptNotes,
                }
              : null
          }
          upiId={process.env.NEXT_PUBLIC_UPI_ID || "eagleleappub@upi"}
          editorEmail={config.contactEmail}
          authorName={session.fullName}
          authorEmail={session.email}
        />
      )}
    </div>
  );
}
