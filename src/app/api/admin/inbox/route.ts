import { NextResponse } from "next/server";
import { z } from "zod";
import type { InquiryStatus } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { sendSingleEmail } from "@backend/services/mailer";

const updateInquirySchema = z.object({
  id: z.string().min(1),
  status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED", "ARCHIVED"]).optional(),
  adminReply: z.string().trim().max(4000).optional().or(z.literal("")),
  sendEmail: z.boolean().default(false),
});

export async function GET(request: Request) {
  const auth = await requirePermission("INBOX_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as InquiryStatus | null;

  const inquiries = await prisma.contactInquiry.findMany({
    where:
      status && ["NEW", "IN_PROGRESS", "RESOLVED", "ARCHIVED"].includes(status)
        ? { status }
        : undefined,
    orderBy: { createdAt: "desc" },
    include: { assignedTo: { select: { fullName: true } } },
  });

  return NextResponse.json({ success: true, inquiries });
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("INBOX_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = updateInquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid inquiry update payload." },
      { status: 400 }
    );
  }

  const inquiry = await prisma.contactInquiry.findUnique({
    where: { id: parsed.data.id },
  });
  if (!inquiry) {
    return NextResponse.json(
      { success: false, message: "Inquiry not found." },
      { status: 404 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.contactInquiry.update({
      where: { id: inquiry.id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.adminReply
          ? {
              adminReply: parsed.data.adminReply,
              repliedAt: new Date(),
              assignedToId: auth.user.sub,
            }
          : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "INQUIRY",
        entityId: inquiry.id,
        action: "UPDATE_CONTACT_INQUIRY",
        details: {
          status: parsed.data.status ?? inquiry.status,
          replied: Boolean(parsed.data.adminReply),
        },
      },
    });

    return rec;
  });

  let mailResult = null;
  if (parsed.data.sendEmail && parsed.data.adminReply) {
    mailResult = await sendSingleEmail({
      to: inquiry.email,
      subject: `Re: ${inquiry.subject} — Zeel Journal Editorial Office`,
      html: `<p>Dear ${inquiry.name},</p><p>${parsed.data.adminReply.replace(/\n/g, "<br/>")}</p>`,
      templateKey: "contact_inquiry_reply",
      idempotencyKey: `inquiry-reply-${inquiry.id}-${Date.now()}`,
    });
  }

  return NextResponse.json({
    success: true,
    inquiry: updated,
    emailDispatched: mailResult?.sent ?? false,
  });
}
