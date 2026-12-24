import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { syncCredentialAccount } from "@backend/auth/better-auth";

const ROLE_ENUM = z.enum([
  "SUPER_ADMIN",
  "EDITOR_IN_CHIEF",
  "EDITOR",
  "REVIEWER",
  "FINANCE",
  "PUBLICATION",
  "CONTENT",
]);

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(100),
  role: ROLE_ENUM,
  specialization: z.string().trim().max(180).optional().or(z.literal("")),
  institution: z.string().trim().max(200).optional().or(z.literal("")),
  expertiseKeywords: z.array(z.string().trim()).optional(),
});

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  role: ROLE_ENUM.optional(),
  isActive: z.boolean().optional(),
  deactivatedReason: z.string().trim().max(300).optional().or(z.literal("")),
  permissions: z.array(z.string().trim()).optional(),
});

export async function GET() {
  const auth = await requirePermission("USERS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      permissions: true,
      specialization: true,
      institution: true,
      isActive: true,
      lastLoginAt: true,
      deactivatedReason: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ success: true, users });
}

export async function POST(request: Request) {
  const auth = await requirePermission("USERS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid user payload." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { success: false, message: "A staff/reviewer user with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName: parsed.data.fullName,
        email,
        passwordHash,
        role: parsed.data.role,
        specialization: parsed.data.specialization || null,
        institution: parsed.data.institution || null,
        expertiseKeywords: parsed.data.expertiseKeywords ?? [],
        isActive: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "USER",
        entityId: user.id,
        action: "CREATE_STAFF_USER",
        details: { email: user.email, role: user.role },
      },
    });

    return user;
  });

  await syncCredentialAccount({
    id: created.id,
    email: created.email,
    name: created.fullName,
    passwordHash,
    role: created.role,
    portal: "admin",
  });

  return NextResponse.json(
    {
      success: true,
      user: {
        id: created.id,
        fullName: created.fullName,
        email: created.email,
        role: created.role,
        isActive: created.isActive,
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("USERS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid update payload." },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: parsed.data.userId },
      data: {
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.isActive !== undefined
          ? { isActive: parsed.data.isActive }
          : {}),
        ...(parsed.data.deactivatedReason !== undefined
          ? { deactivatedReason: parsed.data.deactivatedReason || null }
          : {}),
        ...(parsed.data.permissions !== undefined
          ? { permissions: parsed.data.permissions }
          : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        permissions: true,
      },
    });

    if (parsed.data.isActive === false) {
      await tx.authSession.deleteMany({
        where: { userId: user.id },
      });
    }

    if (parsed.data.role) {
      await tx.authUser.updateMany({
        where: { id: user.id },
        data: { role: parsed.data.role },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "USER",
        entityId: user.id,
        action: "UPDATE_STAFF_USER",
        details: parsed.data,
      },
    });

    return user;
  });

  return NextResponse.json({ success: true, user: updated });
}
