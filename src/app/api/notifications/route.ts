import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser } from "@backend/auth/auth";
import { getUserSession } from "@backend/auth/user-auth";

const markReadSchema = z.object({
  portal: z.enum(["author", "staff"]).optional(),
  notificationId: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

async function resolveActor(portalHint: string | null) {
  const [staffSession, authorSession] = await Promise.all([
    portalHint === "author" ? Promise.resolve(null) : getSessionUser(),
    portalHint === "staff" ? Promise.resolve(null) : getUserSession(),
  ]);

  if (portalHint === "staff" && staffSession) {
    return { recipientType: "STAFF" as const, id: staffSession.sub };
  }
  if (portalHint === "author" && authorSession) {
    return { recipientType: "AUTHOR" as const, id: authorSession.sub };
  }
  if (staffSession && !authorSession) {
    return { recipientType: "STAFF" as const, id: staffSession.sub };
  }
  if (authorSession) {
    return { recipientType: "AUTHOR" as const, id: authorSession.sub };
  }
  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const portalHint = searchParams.get("portal");
  const actor = await resolveActor(portalHint);

  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    );
  }

  const where =
    actor.recipientType === "AUTHOR"
      ? { recipientType: "AUTHOR" as const, authorUserId: actor.id }
      : { recipientType: "STAFF" as const, staffUserId: actor.id };

  const [notifications, unreadCount] = await Promise.all([
    prisma.inAppNotification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        emailLog: {
          select: {
            id: true,
            status: true,
            provider: true,
            sentAt: true,
            errorMessage: true,
          },
        },
      },
    }),
    prisma.inAppNotification.count({
      where: { ...where, isRead: false },
    }),
  ]);

  return NextResponse.json({
    success: true,
    recipientType: actor.recipientType,
    unreadCount,
    notifications,
  });
}

export async function PATCH(request: Request) {
  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = markReadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid notification update payload." },
      { status: 400 }
    );
  }

  const actor = await resolveActor(parsed.data.portal ?? null);
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    );
  }

  const scopeWhere =
    actor.recipientType === "AUTHOR"
      ? { recipientType: "AUTHOR" as const, authorUserId: actor.id }
      : { recipientType: "STAFF" as const, staffUserId: actor.id };

  if (parsed.data.markAll) {
    const updated = await prisma.inAppNotification.updateMany({
      where: { ...scopeWhere, isRead: false },
      data: { isRead: true },
    });
    return NextResponse.json({
      success: true,
      updatedCount: updated.count,
    });
  }

  if (!parsed.data.notificationId) {
    return NextResponse.json(
      { success: false, message: "Provide notificationId or markAll: true." },
      { status: 400 }
    );
  }

  // Strictly scope update to the authenticated user's own notifications
  const updated = await prisma.inAppNotification.updateMany({
    where: {
      id: parsed.data.notificationId,
      ...scopeWhere,
    },
    data: { isRead: true },
  });

  if (updated.count === 0) {
    return NextResponse.json(
      { success: false, message: "Notification not found for this account." },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, updatedCount: updated.count });
}
