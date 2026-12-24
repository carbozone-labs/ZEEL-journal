import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";

export async function GET(request: Request) {
  const auth = await requirePermission("AUTHORS_VIEW");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";

  const [registeredAuthors, submissionAuthors] = await Promise.all([
    prisma.authorUser.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { institution: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        designation: true,
        institution: true,
        createdAt: true,
        submissions: {
          select: { id: true, paperId: true, status: true },
        },
      },
    }),
    prisma.submissionAuthor.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { institution: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { submission: { submittedAt: "desc" } },
      take: 100,
      include: {
        submission: {
          select: { id: true, paperId: true, status: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    success: true,
    registeredAuthors,
    submissionAuthors,
  });
}
