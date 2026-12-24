import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { verifyFileMagicBytes } from "@backend/integrations/storage";
import { createBlindedManuscriptCopy } from "@backend/services/blind-review";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("MANUSCRIPTS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { success: false, message: "Attach a .doc, .docx, or .pdf blinded file." },
      { status: 400 }
    );
  }

  const submission = await prisma.submission.findUnique({
    where: { id },
    select: { id: true, paperId: true, currentRound: true },
  });

  if (!submission) {
    return NextResponse.json(
      { success: false, message: "Submission not found." },
      { status: 404 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const check = verifyFileMagicBytes(buffer, file.name, ["doc", "docx", "pdf"]);
  if (!check.valid) {
    return NextResponse.json(
      { success: false, message: check.error },
      { status: 400 }
    );
  }

  const blinded = await createBlindedManuscriptCopy({
    buffer,
    originalFilename: file.name,
    paperId: submission.paperId,
    roundNumber: submission.currentRound,
  });

  const created = await prisma.submissionFile.create({
    data: {
      submissionId: submission.id,
      roundNumber: submission.currentRound,
      fileCategory: "BLINDED_REVIEW_COPY",
      storageKey: blinded.storageKey,
      safeDownloadName: blinded.safeDownloadName,
      uploadedByRole: auth.user.role,
    },
  });

  return NextResponse.json({ success: true, file: created }, { status: 201 });
}
