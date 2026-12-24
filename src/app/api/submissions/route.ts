import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { submissionPayloadSchema } from "@backend/utils/validators";
import { verifyCaptchaChallenge } from "@backend/integrations/captcha";
import { checkSubmissionRateLimit, getClientIp } from "@backend/utils/rate-limit";
import { uploadPrivateFile } from "@backend/integrations/storage";
import { createBlindedManuscriptCopy } from "@backend/services/blind-review";
import { sendSubmissionEmails } from "@backend/services/mailer";
import { getUserSession } from "@backend/auth/user-auth";
import {
  createInAppNotification,
  findLatestEmailLogId,
  notifyEditorialStaff,
} from "@backend/services/notifications";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkSubmissionRateLimit(ip);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: `Submission rate limit exceeded. Please try again in ${Math.ceil(
          rate.retryAfterSeconds / 60
        )} minute(s).`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const formData = await request.formData();
    const rawPayload = formData.get("payload");

    if (typeof rawPayload !== "string") {
      return NextResponse.json(
        { success: false, message: "Missing submission payload." },
        { status: 400 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawPayload);
    } catch {
      return NextResponse.json(
        { success: false, message: "Malformed JSON payload." },
        { status: 400 }
      );
    }

    const parsed = submissionPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed. Please check all required fields.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const captchaValid = verifyCaptchaChallenge(
      data.captchaToken,
      data.captchaAnswer
    );
    if (!captchaValid) {
      return NextResponse.json(
        {
          success: false,
          message:
            "CAPTCHA verification failed or expired. Please refresh and solve again.",
        },
        { status: 400 }
      );
    }

    const manuscriptFile = formData.get("manuscriptFile");
    if (!(manuscriptFile instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          message: "Manuscript file (.doc or .docx) is required.",
        },
        { status: 400 }
      );
    }

    const plagiarismReport = formData.get("plagiarismReport");
    const aiReport = formData.get("aiReport");

    const manuscriptBuffer = Buffer.from(await manuscriptFile.arrayBuffer());

    const uploadedManuscript = await uploadPrivateFile({
      file: manuscriptFile,
      folder: "manuscripts",
      allowedTypes: ["doc", "docx"],
    });

    const uploadedPlagiarism =
      plagiarismReport instanceof File && plagiarismReport.size > 0
        ? await uploadPrivateFile({
            file: plagiarismReport,
            folder: "plagiarism-reports",
            allowedTypes: ["pdf"],
          })
        : null;

    const uploadedAi =
      aiReport instanceof File && aiReport.size > 0
        ? await uploadPrivateFile({
            file: aiReport,
            folder: "ai-reports",
            allowedTypes: ["pdf"],
          })
        : null;

    const currentYear = new Date().getFullYear();
    const userSession = await getUserSession();

    const createdSubmission = await prisma.$transaction(async (tx) => {
      const sequence = await tx.idSequence.upsert({
        where: { year: currentYear },
        update: { lastNumber: { increment: 1 } },
        create: { year: currentYear, lastNumber: 1 },
      });

      const seqNumber = sequence.lastNumber;
      const paperId = `JRN-${currentYear}-${String(seqNumber).padStart(5, "0")}`;
      const registrationId = `RID${currentYear}JRN${String(seqNumber).padStart(
        3,
        "0"
      )}`;

      const blindedCopy = await createBlindedManuscriptCopy({
        buffer: manuscriptBuffer,
        originalFilename: manuscriptFile.name,
        paperId,
        roundNumber: 1,
      });

      const fileRecords: {
        roundNumber: number;
        fileCategory:
          | "ORIGINAL_MANUSCRIPT"
          | "BLINDED_REVIEW_COPY"
          | "PLAGIARISM_REPORT"
          | "AI_REPORT";
        storageKey: string;
        safeDownloadName: string;
        uploadedByRole: string;
      }[] = [
        {
          roundNumber: 1,
          fileCategory: "ORIGINAL_MANUSCRIPT",
          storageKey: uploadedManuscript.url,
          safeDownloadName: `${paperId}-R1-Original.${manuscriptFile.name.split(".").pop() || "docx"}`,
          uploadedByRole: "AUTHOR",
        },
        {
          roundNumber: 1,
          fileCategory: "BLINDED_REVIEW_COPY",
          storageKey: blindedCopy.storageKey,
          safeDownloadName: blindedCopy.safeDownloadName,
          uploadedByRole: "SYSTEM",
        },
      ];

      if (uploadedPlagiarism) {
        fileRecords.push({
          roundNumber: 1,
          fileCategory: "PLAGIARISM_REPORT",
          storageKey: uploadedPlagiarism.url,
          safeDownloadName: `${paperId}-R1-PlagiarismReport.pdf`,
          uploadedByRole: "AUTHOR",
        });
      }

      if (uploadedAi) {
        fileRecords.push({
          roundNumber: 1,
          fileCategory: "AI_REPORT",
          storageKey: uploadedAi.url,
          safeDownloadName: `${paperId}-R1-AIReport.pdf`,
          uploadedByRole: "AUTHOR",
        });
      }

      return tx.submission.create({
        data: {
          paperId,
          registrationId,
          authorUserId: userSession?.sub ?? null,
          previousPaperId: data.previousPaperId || null,
          title: data.title,
          researchArea: data.researchArea,
          language: data.language,
          manuscriptFileUrl: uploadedManuscript.url,
          plagiarismReportUrl: uploadedPlagiarism?.url ?? null,
          aiReportUrl: uploadedAi?.url ?? null,
          addressLine1: data.addressLine1,
          addressLine2: data.addressLine2 || null,
          city: data.city,
          state: data.state,
          country: data.country,
          pincode: data.pincode,
          declarationsAccepted: data.declarationsAccepted,
          fundingStatement: data.fundingStatement || null,
          ethicsApproval: data.ethicsApproval || null,
          conflictOfInterest: data.conflictOfInterest || null,
          dataAvailability: data.dataAvailability || null,
          aiUseDisclosure: data.aiUseDisclosure || null,
          status: "SUBMITTED",
          authors: {
            create: data.authors.map((author, index) => ({
              authorOrder: index + 1,
              isCorresponding: index === 0,
              fullName: author.fullName,
              designation: author.designation,
              institution: author.institution,
              email: author.email,
              mobile: author.mobile,
            })),
          },
          files: {
            create: fileRecords,
          },
        },
        include: {
          authors: {
            orderBy: { authorOrder: "asc" },
          },
        },
      });
    });

    const correspondingAuthor = createdSubmission.authors[0];
    const emailResult = await sendSubmissionEmails({
      paperId: createdSubmission.paperId,
      registrationId: createdSubmission.registrationId,
      title: createdSubmission.title,
      researchArea: createdSubmission.researchArea,
      language: createdSubmission.language,
      correspondingAuthorName: correspondingAuthor.fullName,
      correspondingAuthorEmail: correspondingAuthor.email,
      submittedAt: createdSubmission.submittedAt,
    });

    const emailLogId = await findLatestEmailLogId(correspondingAuthor.email);
    if (userSession?.sub) {
      await createInAppNotification({
        recipientType: "AUTHOR",
        authorUserId: userSession.sub,
        title: `Submission Received: ${createdSubmission.paperId}`,
        message: `Your manuscript "${createdSubmission.title}" has been logged with Registration ID ${createdSubmission.registrationId}.`,
        linkUrl: `/dashboard/submissions/${createdSubmission.id}`,
        emailLogId,
      });
    }
    await notifyEditorialStaff({
      title: `New Manuscript: ${createdSubmission.paperId}`,
      message: `${correspondingAuthor.fullName} submitted "${createdSubmission.title}" (${createdSubmission.researchArea}).`,
      linkUrl: `/admin/submissions/${createdSubmission.id}`,
    });

    return NextResponse.json(
      {
        success: true,
        paperId: createdSubmission.paperId,
        registrationId: createdSubmission.registrationId,
        submittedAt: createdSubmission.submittedAt,
        emailDispatched: emailResult.sent,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "An unexpected error occurred during submission.";
    console.error("POST /api/submissions error:", error);
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
