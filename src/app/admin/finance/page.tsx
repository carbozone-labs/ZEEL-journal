import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { computeCurrencySeparatedTotals } from "@backend/services/finance";
import { FinanceManagerClient } from "@frontend/components/admin/FinanceManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminFinancePage() {
  await requirePagePermission("FINANCE_MANAGE");

  const payments = await prisma.submissionPayment.findMany({
    orderBy: { submission: { submittedAt: "desc" } },
    include: {
      submission: {
        select: { id: true, paperId: true },
      },
    },
  });

  const totals = computeCurrencySeparatedTotals(payments);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Payments, Invoices &amp; Reconciliation
        </h1>
        <p className="text-sm text-slate-600">
          Currency-separated APC revenue, Razorpay reconciliation, PDF invoices,
          and refund ledger.
        </p>
      </div>

      <FinanceManagerClient
        totals={totals}
        payments={payments.map((p) => ({
          id: p.id,
          submissionId: p.submission.id,
          paperId: p.submission.paperId,
          currency: p.currency,
          amount: p.amount.toString(),
          gateway: p.gateway,
          paymentMethod: p.paymentMethod,
          transactionRef: p.transactionRef,
          razorpayOrderId: p.razorpayOrderId,
          razorpayPaymentId: p.razorpayPaymentId,
          invoiceNumber: p.invoiceNumber,
          paymentStatus: p.paymentStatus,
          refundAmount: p.refundAmount?.toString() ?? null,
          refundReason: p.refundReason,
          copyrightFormReceived: p.copyrightFormReceived,
          undertakingFormReceived: p.undertakingFormReceived,
        }))}
      />
    </div>
  );
}
