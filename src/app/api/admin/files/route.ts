import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { EDITOR_ROLES, requireApiSession } from "@backend/auth/auth";
import { resolvePrivateFileDownload } from "@backend/integrations/storage";

export async function GET(request: Request) {
  const auth = await requireApiSession([...EDITOR_ROLES, "REVIEWER"]);
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const fileId = searchParams.get("fileId");
  const key = searchParams.get("key");
  const submissionId = searchParams.get("submissionId");

  let targetStorageKey: string | null = null;
  let downloadFilename: string | null = null;

  if (fileId) {
    const fileRecord = await prisma.submissionFile.findUnique({
      where: { id: fileId },
    });

    if (!fileRecord) {
      return NextResponse.json(
        { success: false, message: "File record not found." },
        { status: 404 }
      );
    }

    if (auth.user.role === "REVIEWER") {
      if (fileRecord.fileCategory !== "BLINDED_REVIEW_COPY") {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: Reviewers may only access blinded review copies.",
          },
          { status: 403 }
        );
      }

      const assignment = await prisma.reviewAssignment.findFirst({
        where: {
          submissionId: fileRecord.submissionId,
          reviewerId: auth.user.sub,
          invitationStatus: { in: ["ACCEPTED", "COMPLETED"] },
          conflictDeclared: false,
        },
      });

      if (!assignment) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: You must accept the review invitation and confirm no conflict of interest before downloading.",
          },
          { status: 403 }
        );
      }
    }

    targetStorageKey = fileRecord.storageKey;
    downloadFilename = fileRecord.safeDownloadName;
  } else {
    if (!key || !submissionId) {
      return NextResponse.json(
        { success: false, message: "Missing fileId, or key and submissionId." },
        { status: 400 }
      );
    }

    if (auth.user.role === "REVIEWER") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: Reviewers must download blinded copies via authorized fileId.",
        },
        { status: 403 }
      );
    }

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      select: {
        manuscriptFileUrl: true,
        plagiarismReportUrl: true,
        aiReportUrl: true,
      },
    });

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission not found." },
        { status: 404 }
      );
    }

    const allowedUrls = [
      submission.manuscriptFileUrl,
      submission.plagiarismReportUrl,
      submission.aiReportUrl,
    ].filter(Boolean);

    if (!allowedUrls.includes(key)) {
      return NextResponse.json(
        { success: false, message: "File does not belong to this submission." },
        { status: 403 }
      );
    }

    targetStorageKey = key;
  }

  try {
    const resolved = await resolvePrivateFileDownload(targetStorageKey);
    if (resolved.mode === "redirect") {
      return NextResponse.redirect(resolved.url);
    }
    return new NextResponse(new Uint8Array(resolved.buffer), {
      status: 200,
      headers: {
        "Content-Type": resolved.contentType,
        "Content-Disposition": `attachment; filename="${downloadFilename || resolved.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/files error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to retrieve private file." },
      { status: 404 }
    );
  }
}
