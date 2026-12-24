import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { uploadPrivateFile } from "@backend/integrations/storage";
import { createBlindedManuscriptCopy } from "@backend/services/blind-review";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Author authentication required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const submission = await prisma.submission.findFirst({
    where: { id, authorUserId: session.sub },
  });

  if (!submission) {
    return NextResponse.json(
      { success: false, message: "Submission not found." },
      { status: 404 }
    );
  }

  if (submission.status !== "REVISION_REQUIRED") {
    return NextResponse.json(
      {
        success: false,
        message: "Revisions can only be uploaded when status is REVISION_REQUIRED.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const revisedFile = formData.get("revisedManuscript");
    const responseFile = formData.get("responseToReviewers");

    if (!(revisedFile instanceof File) || revisedFile.size === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Revised manuscript (.doc or .docx) is required.",
        },
        { status: 400 }
      );
    }

    const nextRound = submission.currentRound + 1;
    const revisedBuffer = Buffer.from(await revisedFile.arrayBuffer());

    const uploadedRevised = await uploadPrivateFile({
      file: revisedFile,
      folder: "manuscripts",
      allowedTypes: ["doc", "docx"],
    });

    const blinded = await createBlindedManuscriptCopy({
      buffer: revisedBuffer,
      originalFilename: revisedFile.name,
      paperId: submission.paperId,
      roundNumber: nextRound,
    });

    const uploadedResponse =
      responseFile instanceof File && responseFile.size > 0
        ? await uploadPrivateFile({
            file: responseFile,
            folder: "manuscripts",
            allowedTypes: ["pdf", "doc", "docx"],
          })
        : null;

    const filesToCreate: {
      roundNumber: number;
      fileCategory:
        | "REVISED_MANUSCRIPT"
        | "BLINDED_REVIEW_COPY"
        | "RESPONSE_TO_REVIEWERS";
      storageKey: string;
      safeDownloadName: string;
      uploadedByRole: string;
    }[] = [
      {
        roundNumber: nextRound,
        fileCategory: "REVISED_MANUSCRIPT",
        storageKey: uploadedRevised.url,
        safeDownloadName: `${submission.paperId}-R${nextRound}-Revised.${revisedFile.name.split(".").pop() || "docx"}`,
        uploadedByRole: "AUTHOR",
      },
      {
        roundNumber: nextRound,
        fileCategory: "BLINDED_REVIEW_COPY",
        storageKey: blinded.storageKey,
        safeDownloadName: blinded.safeDownloadName,
        uploadedByRole: "SYSTEM",
      },
    ];

    if (uploadedResponse && responseFile instanceof File) {
      filesToCreate.push({
        roundNumber: nextRound,
        fileCategory: "RESPONSE_TO_REVIEWERS",
        storageKey: uploadedResponse.url,
        safeDownloadName: `${submission.paperId}-R${nextRound}-Response.${responseFile.name.split(".").pop() || "pdf"}`,
        uploadedByRole: "AUTHOR",
      });
    }

    const updated = await prisma.submission.update({
      where: { id: submission.id },
      data: {
        currentRound: nextRound,
        status: "REVISION_SUBMITTED",
        manuscriptFileUrl: uploadedRevised.url,
        files: {
          create: filesToCreate,
        },
      },
    });

    return NextResponse.json({
      success: true,
      currentRound: updated.currentRound,
      status: updated.status,
      message: `Round ${nextRound} revision submitted successfully!`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload revision.";
    console.error("POST revise error:", error);
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
