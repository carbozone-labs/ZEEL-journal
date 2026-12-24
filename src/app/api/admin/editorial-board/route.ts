import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { sendSingleEmail } from "@backend/services/mailer";

const reviewAppSchema = z.object({
  action: z.enum(["APPROVE_APPLICATION", "REJECT_APPLICATION"]),
  applicationId: z.string().uuid(),
  boardRole: z
    .enum(["EDITOR_IN_CHIEF", "ASSOCIATE_EDITOR", "ADVISORY_BOARD"])
    .default("ASSOCIATE_EDITOR"),
  reviewNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

const memberActionSchema = z.object({
  action: z.enum(["TOGGLE_ACTIVE", "UPDATE_ORDER"]),
  memberId: z.string().uuid(),
  displayOrder: z.coerce.number().int().min(0).optional(),
});

const addMemberSchema = z.object({
  action: z.literal("ADD_MEMBER"),
  fullName: z.string().trim().min(2).max(150),
  boardRole: z.enum(["EDITOR_IN_CHIEF", "ASSOCIATE_EDITOR", "ADVISORY_BOARD"]),
  designation: z.string().trim().min(2).max(300),
  institution: z.string().trim().min(2).max(300),
  specialization: z.string().trim().max(200).optional(),
});

const deleteMemberSchema = z.object({
  action: z.literal("DELETE_MEMBER"),
  memberId: z.string().uuid(),
});

export async function GET() {
  const auth = await requirePermission("BOARD_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const [members, applications] = await Promise.all([
    prisma.editorialBoardMember.findMany({
      orderBy: [{ boardRole: "asc" }, { displayOrder: "asc" }],
    }),
    prisma.editorialApplication.findMany({
      orderBy: { createdAt: "desc" },
      include: { reviewedBy: { select: { fullName: true } } },
    }),
  ]);

  return NextResponse.json({ success: true, members, applications });
}

export async function POST(request: Request) {
  const auth = await requirePermission("BOARD_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();

  if (
    body?.action === "APPROVE_APPLICATION" ||
    body?.action === "REJECT_APPLICATION"
  ) {
    const parsed = reviewAppSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid application action payload." },
        { status: 400 }
      );
    }

    const app = await prisma.editorialApplication.findUnique({
      where: { id: parsed.data.applicationId },
    });
    if (!app) {
      return NextResponse.json(
        { success: false, message: "Application not found." },
        { status: 404 }
      );
    }

    const isApprove = parsed.data.action === "APPROVE_APPLICATION";

    const result = await prisma.$transaction(async (tx) => {
      const updatedApp = await tx.editorialApplication.update({
        where: { id: app.id },
        data: {
          status: isApprove ? "APPROVED" : "REJECTED",
          assignedBoardRole: isApprove ? parsed.data.boardRole : null,
          reviewedById: auth.user.sub,
          reviewNotes: parsed.data.reviewNotes || null,
          reviewedAt: new Date(),
        },
      });

      let member = null;
      if (isApprove) {
        member = await tx.editorialBoardMember.create({
          data: {
            fullName: app.fullName,
            boardRole: parsed.data.boardRole,
            designation: app.designation,
            institution: app.institution,
            specialization: app.specialization,
            orcidOrScholarUrl: app.orcidOrScholarUrl,
            displayOrder: 10,
            isActive: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "CMS",
          entityId: app.id,
          action: parsed.data.action,
          details: {
            applicantEmail: app.email,
            boardRole: isApprove ? parsed.data.boardRole : null,
          },
        },
      });

      return { updatedApp, member };
    });

    if (isApprove) {
      await sendSingleEmail({
        to: app.email,
        subject: "Welcome to the Editorial Board — Zeel Journal",
        html: `<p>Dear <strong>${app.fullName}</strong>,</p><p>Your application to join the Editorial Board of ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal) has been approved as <strong>${parsed.data.boardRole.replace(/_/g, " ")}</strong>.</p>`,
        templateKey: "editorial_board_welcome",
        idempotencyKey: `board-welcome-${app.id}`,
      });
    }

    revalidatePath("/editorial-board");
    return NextResponse.json({ success: true, ...result });
  }

  if (body?.action === "ADD_MEMBER") {
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Name, designation and institution are required." },
        { status: 400 }
      );
    }
    const { action, specialization, ...fields } = parsed.data;
    const last = await prisma.editorialBoardMember.aggregate({
      where: { boardRole: fields.boardRole },
      _max: { displayOrder: true },
    });
    const member = await prisma.editorialBoardMember.create({
      data: {
        ...fields,
        specialization: specialization || null,
        displayOrder: (last._max.displayOrder ?? 0) + 1,
      },
    });
    await prisma.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "CMS",
        entityId: member.id,
        action,
        details: { fullName: member.fullName },
      },
    });
    revalidatePath("/editorial-board");
    return NextResponse.json({ success: true, member });
  }

  if (body?.action === "DELETE_MEMBER") {
    const parsed = deleteMemberSchema.safeParse(body);
    const member = parsed.success
      ? await prisma.editorialBoardMember.findUnique({
          where: { id: parsed.data.memberId },
        })
      : null;
    if (!member) {
      return NextResponse.json(
        { success: false, message: "Board member not found." },
        { status: 404 }
      );
    }
    await prisma.$transaction([
      prisma.editorialBoardMember.delete({ where: { id: member.id } }),
      prisma.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "CMS",
          entityId: member.id,
          action: "DELETE_MEMBER",
          details: { fullName: member.fullName },
        },
      }),
    ]);
    revalidatePath("/editorial-board");
    return NextResponse.json({ success: true });
  }

  const parsedMember = memberActionSchema.safeParse(body);
  if (!parsedMember.success) {
    return NextResponse.json(
      { success: false, message: "Invalid board member action." },
      { status: 400 }
    );
  }

  const current = await prisma.editorialBoardMember.findUnique({
    where: { id: parsedMember.data.memberId },
  });
  if (!current) {
    return NextResponse.json(
      { success: false, message: "Board member not found." },
      { status: 404 }
    );
  }

  const updated = await prisma.editorialBoardMember.update({
    where: { id: current.id },
    data:
      parsedMember.data.action === "TOGGLE_ACTIVE"
        ? { isActive: !current.isActive }
        : { displayOrder: parsedMember.data.displayOrder ?? current.displayOrder },
  });

  revalidatePath("/editorial-board");
  return NextResponse.json({ success: true, member: updated });
}
