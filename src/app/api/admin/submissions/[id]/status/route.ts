import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { statusUpdateSchema } from "@backend/utils/validators";
import { sendStatusChangeEmail } from "@backend/services/mailer";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("DECISIONS_ISSUE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = statusUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid status payload." },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const submission = await tx.submission.update({
        where: { id },
        data: { status: parsed.data.status },
        include: {
          authors: {
            where: { isCorresponding: true },
            take: 1,
          },
        },
      });

      if (parsed.data.status === "ACCEPTED") {
        await tx.submissionPayment.upsert({
          where: { submissionId: id },
          update: {},
          create: {
            submissionId: id,
            currency: submission.country.toLowerCase() === "india" ? "INR" : "USD",
            amount: submission.country.toLowerCase() === "india" ? 900.0 : 14.0,
            paymentStatus: "PENDING",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "SUBMISSION",
          entityId: id,
          action: "UPDATE_STATUS",
          details: {
            status: parsed.data.status,
            remarks: parsed.data.remarks ?? null,
          },
        },
      });

      return submission;
    });

    const corresponding = updated.authors[0];
    if (corresponding) {
      await sendStatusChangeEmail({
        paperId: updated.paperId,
        registrationId: updated.registrationId,
        title: updated.title,
        newStatus: updated.status,
        remarks: parsed.data.remarks,
        correspondingAuthorName: corresponding.fullName,
        correspondingAuthorEmail: corresponding.email,
      });
    }

    return NextResponse.json({ success: true, status: updated.status }, { status: 200 });
  } catch (error) {
    console.error("PATCH status error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update submission status." },
      { status: 500 }
    );
  }
}
