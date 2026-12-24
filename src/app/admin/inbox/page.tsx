import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { InboxManagerClient } from "@frontend/components/admin/InboxManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminInboxPage() {
  await requirePagePermission("INBOX_MANAGE");

  const inquiries = await prisma.contactInquiry.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Contact &amp; Support Inbox
        </h1>
        <p className="text-sm text-slate-600">
          Respond to author and reader inquiries via Resend and track resolution
          status.
        </p>
      </div>

      <InboxManagerClient
        inquiries={inquiries.map((i) => ({
          ...i,
          createdAt: i.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
