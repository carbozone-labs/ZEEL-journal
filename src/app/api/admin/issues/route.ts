import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";

const createVolumeSchema = z.object({
  action: z.literal("CREATE_VOLUME"),
  volumeNumber: z.coerce.number().int().positive(),
  publicationYear: z.coerce.number().int().min(2000).max(2100),
  title: z.string().trim().min(3).max(120),
});

const createIssueSchema = z.object({
  action: z.literal("CREATE_ISSUE"),
  volumeId: z.string().uuid(),
  issueNumber: z.coerce.number().int().positive(),
  issueType: z.enum(["REGULAR", "SPECIAL_CONFERENCE"]),
  periodLabel: z.string().trim().min(3).max(160),
  coverImageUrl: z.string().trim().optional().or(z.literal("")),
  submissionDeadline: z.string().optional().or(z.literal("")),
  isCurrentIssue: z.boolean().default(false),
});

const setCurrentSchema = z.object({
  action: z.literal("SET_CURRENT"),
  issueId: z.string().uuid(),
});

export async function POST(request: Request) {
  const auth = await requirePermission("ISSUES_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const body = await request.json();

    if (body?.action === "CREATE_VOLUME") {
      const parsed = createVolumeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, message: "Invalid volume data." }, { status: 400 });
      }
      const volume = await prisma.volume.create({
        data: {
          volumeNumber: parsed.data.volumeNumber,
          publicationYear: parsed.data.publicationYear,
          title: parsed.data.title,
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "ISSUE",
          entityId: volume.id,
          action: "CREATE_VOLUME",
          details: parsed.data,
        },
      });
      revalidatePath("/archives");
      return NextResponse.json({ success: true, volume }, { status: 201 });
    }

    if (body?.action === "CREATE_ISSUE") {
      const parsed = createIssueSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, message: "Invalid issue data." }, { status: 400 });
      }

      const issue = await prisma.$transaction(async (tx) => {
        if (parsed.data.isCurrentIssue) {
          await tx.issue.updateMany({ data: { isCurrentIssue: false } });
        }
        const created = await tx.issue.create({
          data: {
            volumeId: parsed.data.volumeId,
            issueNumber: parsed.data.issueNumber,
            issueType: parsed.data.issueType,
            periodLabel: parsed.data.periodLabel,
            coverImageUrl: parsed.data.coverImageUrl || null,
            submissionDeadline: parsed.data.submissionDeadline
              ? new Date(parsed.data.submissionDeadline)
              : null,
            isCurrentIssue: parsed.data.isCurrentIssue,
            publishedAt: new Date(),
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: auth.user.sub,
            entityType: "ISSUE",
            entityId: created.id,
            action: "CREATE_ISSUE",
            details: parsed.data,
          },
        });
        return created;
      });

      revalidatePath("/current-issue");
      revalidatePath("/archives");
      revalidatePath("/special-issues");
      return NextResponse.json({ success: true, issue }, { status: 201 });
    }

    if (body?.action === "SET_CURRENT") {
      const parsed = setCurrentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, message: "Invalid issueId." }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.issue.updateMany({ data: { isCurrentIssue: false } });
        await tx.issue.update({
          where: { id: parsed.data.issueId },
          data: { isCurrentIssue: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: auth.user.sub,
            entityType: "ISSUE",
            entityId: parsed.data.issueId,
            action: "SET_CURRENT_ISSUE",
            details: parsed.data,
          },
        });
      });

      revalidatePath("/current-issue");
      revalidatePath("/archives");
      return NextResponse.json({ success: true }, { status: 200 });
    }

    return NextResponse.json({ success: false, message: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/issues error:", error);
    return NextResponse.json({ success: false, message: "Operation failed." }, { status: 500 });
  }
}
