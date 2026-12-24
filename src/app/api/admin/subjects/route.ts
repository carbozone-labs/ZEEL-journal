import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";

const subjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20),
  description: z.string().trim().min(5).max(500),
  displayOrder: z.coerce.number().int().min(0).default(1),
});

const patchSubjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  code: z.string().trim().min(2).max(20).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requirePermission("SUBJECTS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const subjects = await prisma.subjectArea.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ success: true, subjects });
}

export async function POST(request: Request) {
  const auth = await requirePermission("SUBJECTS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = subjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid subject area payload." },
      { status: 400 }
    );
  }

  const subject = await prisma.$transaction(async (tx) => {
    const created = await tx.subjectArea.create({
      data: parsed.data,
    });
    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "CMS",
        entityId: created.id,
        action: "CREATE_SUBJECT_AREA",
        details: parsed.data,
      },
    });
    return created;
  });

  revalidatePath("/");
  revalidatePath("/submit-paper");
  return NextResponse.json({ success: true, subject }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("SUBJECTS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = patchSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid subject update payload." },
      { status: 400 }
    );
  }

  const { id, ...fields } = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.subjectArea.update({
      where: { id },
      data: fields,
    });
    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "CMS",
        entityId: id,
        action: "UPDATE_SUBJECT_AREA",
        details: fields,
      },
    });
    return rec;
  });

  revalidatePath("/");
  revalidatePath("/submit-paper");
  return NextResponse.json({ success: true, subject: updated });
}
