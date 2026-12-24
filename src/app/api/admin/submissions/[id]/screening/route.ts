import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { notifyAuthor } from "@backend/services/mailer";
import { requirePermission } from "@backend/auth/rbac";

const screeningSchema = z.object({
  handlingEditorId: z.string().uuid().optional().or(z.literal("")),
  status: z.enum(["SCREENING", "UNDER_REVIEW", "REJECTED"]).optional(),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
  noteVisibility: z.enum(["INTERNAL_ONLY", "AUTHOR_VISIBLE"]).default("INTERNAL_ONLY"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("MANUSCRIPTS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = screeningSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid screening payload." },
      { status: 400 }
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.submission.update({
        where: { id },
        data: {
          ...(parsed.data.handlingEditorId
            ? { handlingEditorId: parsed.data.handlingEditorId }
            : {}),
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
        },
      });

      if (parsed.data.note) {
        await tx.editorialNote.create({
          data: {
            submissionId: id,
            authorId: auth.user.sub,
            visibility: parsed.data.noteVisibility,
            message: parsed.data.note,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "SUBMISSION",
          entityId: id,
          action: "EDITORIAL_SCREENING",
          details: parsed.data,
        },
      });
    });

    if (parsed.data.status) {
      const state = parsed.data.status.replace(/_/g, " ").toLowerCase();
      await notifyAuthor(id, "Status update", `Your paper is now: ${state}.`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST screening error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save screening details." },
      { status: 500 }
    );
  }
}
