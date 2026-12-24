import { NextResponse } from "next/server";
import type { AuditEntityType, Prisma } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";

const VALID_ENTITY_TYPES = new Set([
  "SUBMISSION",
  "ARTICLE",
  "ISSUE",
  "CMS",
  "USER",
  "FINANCE",
  "INQUIRY",
  "SETTINGS",
]);

export async function GET(request: Request) {
  const auth = await requirePermission("AUDIT_VIEW");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entityType");
  const action = searchParams.get("action")?.trim();
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = 25;

  const where: Prisma.AuditLogWhereInput = {};
  if (entityType && VALID_ENTITY_TYPES.has(entityType)) {
    where.entityType = entityType as AuditEntityType;
  }
  if (action) {
    where.action = { contains: action, mode: "insensitive" };
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        actor: { select: { fullName: true, email: true, role: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return NextResponse.json({
    success: true,
    logs,
    total,
    page,
    pageSize,
  });
}
