import { prisma } from "@backend/utils/prisma";

export interface CreateNotificationInput {
  recipientType: "AUTHOR" | "STAFF";
  authorUserId?: string | null;
  staffUserId?: string | null;
  title: string;
  message: string;
  linkUrl?: string | null;
  emailLogId?: string | null;
}

export async function createInAppNotification(
  input: CreateNotificationInput
): Promise<string | null> {
  if (input.recipientType === "AUTHOR" && !input.authorUserId) return null;
  if (input.recipientType === "STAFF" && !input.staffUserId) return null;

  try {
    const rec = await prisma.inAppNotification.create({
      data: {
        recipientType: input.recipientType,
        authorUserId:
          input.recipientType === "AUTHOR" ? input.authorUserId ?? null : null,
        staffUserId:
          input.recipientType === "STAFF" ? input.staffUserId ?? null : null,
        title: input.title,
        message: input.message,
        linkUrl: input.linkUrl ?? null,
        emailLogId: input.emailLogId ?? null,
      },
      select: { id: true },
    });
    return rec.id;
  } catch (err) {
    console.warn("[Notifications] Failed to create notification:", {
      recipientType: input.recipientType,
      reason: err instanceof Error ? err.message : "Database unavailable",
    });
    return null;
  }
}

export async function notifyEditorialStaff(params: {
  title: string;
  message: string;
  linkUrl?: string | null;
  roles?: (
    | "SUPER_ADMIN"
    | "EDITOR_IN_CHIEF"
    | "EDITOR"
    | "FINANCE"
    | "PUBLICATION"
  )[];
  emailLogId?: string | null;
}) {
  try {
    const staff = await prisma.user.findMany({
      where: {
        isActive: true,
        role: {
          in: params.roles ?? ["SUPER_ADMIN", "EDITOR_IN_CHIEF", "EDITOR"],
        },
      },
      select: { id: true },
    });
    if (staff.length === 0) return;

    await prisma.inAppNotification.createMany({
      data: staff.map((s) => ({
        recipientType: "STAFF",
        staffUserId: s.id,
        title: params.title,
        message: params.message,
        linkUrl: params.linkUrl ?? null,
        emailLogId: params.emailLogId ?? null,
      })),
    });
  } catch (err) {
    console.warn("[Notifications] Failed to notify editorial staff:", {
      reason: err instanceof Error ? err.message : "Database unavailable",
    });
  }
}

export async function findLatestEmailLogId(
  recipient: string,
  templateKey?: string
): Promise<string | null> {
  try {
    const log = await prisma.emailLog.findFirst({
      where: {
        recipient: recipient.toLowerCase(),
        ...(templateKey ? { templateKey } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    return log?.id ?? null;
  } catch {
    return null;
  }
}
