import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { resolvePrivateFileDownload } from "@backend/integrations/storage";

const proofResponseSchema = z.object({
  action: z.enum(["APPROVE", "REQUEST_CORRECTIONS"]),
  notes: z.string().trim().max(3000).optional().or(z.literal("")),
});

export async function GET(
  _request: Request,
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
    select: { paperId: true, galleyProofUrl: true },
  });

  if (!submission || !submission.galleyProofUrl) {
    return NextResponse.json(
      { success: false, message: "Galley proof not found." },
      { status: 404 }
    );
  }

  const resolved = await resolvePrivateFileDownload(submission.galleyProofUrl);
  if (resolved.mode === "redirect") {
    return NextResponse.redirect(resolved.url);
  }
  return new NextResponse(new Uint8Array(resolved.buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${submission.paperId}-GalleyProof.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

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
  const body = await request.json();
  const parsed = proofResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid proof response payload." },
      { status: 400 }
    );
  }

  const submission = await prisma.submission.findFirst({
    where: { id, authorUserId: session.sub },
  });

  if (!submission || !submission.galleyProofUrl) {
    return NextResponse.json(
      { success: false, message: "Galley proof not available for this submission." },
      { status: 404 }
    );
  }

  const approved = parsed.data.action === "APPROVE";
  const prevChecklist =
    (submission.productionChecklist as Record<string, boolean> | null) ?? {};

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      authorProofApproved: approved,
      authorProofNotes: parsed.data.notes || null,
      productionChecklist: {
        ...prevChecklist,
        proofApproved: approved,
      },
    },
  });

  return NextResponse.json({
    success: true,
    authorProofApproved: approved,
    message: approved
      ? "Galley proof approved for final publication!"
      : "Proof correction notes sent to Editorial Office.",
  });
}
