import crypto from "crypto";
import { Resend } from "resend";
import nodemailer from "nodemailer";
import { prisma } from "@backend/utils/prisma";

export interface SubmissionEmailData {
  paperId: string;
  registrationId: string;
  title: string;
  researchArea: string;
  language: string;
  correspondingAuthorName: string;
  correspondingAuthorEmail: string;
  submittedAt: Date;
}

export interface StatusEmailData {
  paperId: string;
  registrationId: string;
  title: string;
  newStatus: string;
  remarks?: string;
  correspondingAuthorName: string;
  correspondingAuthorEmail: string;
}

export interface MailDispatchResult {
  sent: boolean;
  configured: boolean;
  messageId?: string;
  deduplicated?: boolean;
  error?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildAuthorReceiptHtml(data: SubmissionEmailData): string {
  return `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #0F2942; color: #ffffff; padding: 20px 24px; border-bottom: 4px solid #C88A1E;">
        <h2 style="margin: 0; font-size: 20px;">Manuscript Submission Confirmed</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #e2e8f0;">ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal)</p>
      </div>
      <div style="padding: 24px; background-color: #ffffff;">
        <p style="margin-top: 0;">Dear <strong>${escapeHtml(data.correspondingAuthorName)}</strong>,</p>
        <p>Thank you for submitting your manuscript to Zeel Journal. Your submission has been logged for editorial screening and double-blind peer review.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 14px;">
          <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Paper ID</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: bold; color: #0F2942;">${escapeHtml(data.paperId)}</td></tr>
          <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Registration ID</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: bold; color: #0D7A5F;">${escapeHtml(data.registrationId)}</td></tr>
          <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Manuscript Title</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(data.title)}</td></tr>
          <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Research Area</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(data.researchArea)} (${escapeHtml(data.language)})</td></tr>
        </table>
      </div>
    </div>
  `;
}

function buildEditorAlertHtml(data: SubmissionEmailData): string {
  return `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto;">
      <h2 style="color: #0F2942;">New Manuscript Submission: ${escapeHtml(data.paperId)}</h2>
      <p><strong>Registration ID:</strong> ${escapeHtml(data.registrationId)}</p>
      <p><strong>Title:</strong> ${escapeHtml(data.title)}</p>
      <p><strong>Corresponding Author:</strong> ${escapeHtml(data.correspondingAuthorName)} (${escapeHtml(data.correspondingAuthorEmail)})</p>
    </div>
  `;
}

function buildStatusEmailHtml(data: StatusEmailData): string {
  const isAccepted = data.newStatus === "ACCEPTED";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";

  return `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #0F2942; color: #ffffff; padding: 20px 24px; border-bottom: 4px solid #C88A1E;">
        <h2 style="margin: 0; font-size: 20px;">Editorial Decision Update: ${escapeHtml(data.newStatus.replace("_", " "))}</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #e2e8f0;">Paper ID: ${escapeHtml(data.paperId)} | Reg ID: ${escapeHtml(data.registrationId)}</p>
      </div>
      <div style="padding: 24px; background-color: #ffffff;">
        <p>Dear <strong>${escapeHtml(data.correspondingAuthorName)}</strong>,</p>
        <p>The editorial status for your manuscript <em>"${escapeHtml(data.title)}"</em> has been updated to <strong>${escapeHtml(data.newStatus)}</strong>.</p>
        ${data.remarks ? `<div style="background: #f8fafc; border-left: 4px solid #C88A1E; padding: 12px 16px; margin: 16px 0; font-size: 14px;"><strong>Editorial Remarks:</strong><br/>${escapeHtml(data.remarks)}</div>` : ""}
        ${
          isAccepted
            ? `<div style="background: #E8F5F1; border: 1px solid #C7E7DE; border-radius: 6px; padding: 16px; margin-top: 16px; font-size: 14px;">
                <strong style="color: #095D48;">Next Steps for Final Publication:</strong>
                <ol style="margin: 8px 0 0; padding-left: 18px; line-height: 1.6;">
                  <li>Remit the Paper Processing Charge: <strong>₹900 INR</strong> (Indian Authors) or <strong>$14 USD</strong> (Foreign Authors).</li>
                  <li>Complete &amp; return the <a href="${siteUrl}/templates/copyright-form.pdf">Copyright Transfer Form</a> and <a href="${siteUrl}/templates/undertaking-form.pdf">Author Undertaking Form</a> to editor@bjddjournal.org citing <strong>${escapeHtml(data.paperId)}</strong>.</li>
                </ol>
              </div>`
            : ""
        }
      </div>
    </div>
  `;
}

function buildIdempotencyKey(
  templateKey: string,
  recipient: string,
  uniqueSeed?: string
): string {
  const raw = `${templateKey}:${recipient.toLowerCase()}:${uniqueSeed || crypto.randomUUID()}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 48);
}

async function tryUpsertEmailLog(params: {
  recipient: string;
  subject: string;
  templateKey: string;
  idempotencyKey: string;
  status: "QUEUED" | "SENT" | "FAILED";
  providerMessageId?: string | null;
  errorMessage?: string | null;
}) {
  try {
    await prisma.emailLog.upsert({
      where: { idempotencyKey: params.idempotencyKey },
      update: {
        status: params.status,
        providerMessageId: params.providerMessageId ?? undefined,
        errorMessage: params.errorMessage ?? null,
        sentAt: params.status === "SENT" ? new Date() : undefined,
      },
      create: {
        recipient: params.recipient,
        subject: params.subject,
        templateKey: params.templateKey,
        provider: "RESEND",
        status: params.status,
        idempotencyKey: params.idempotencyKey,
        providerMessageId: params.providerMessageId ?? null,
        errorMessage: params.errorMessage ?? null,
        sentAt: params.status === "SENT" ? new Date() : null,
      },
    });
  } catch (dbErr) {
    console.warn("[Mailer] Unable to persist EmailLog entry:", {
      templateKey: params.templateKey,
      reason: dbErr instanceof Error ? dbErr.message : "Database unavailable",
    });
  }
}

export async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  templateKey?: string;
  idempotencyKey?: string;
  attachments?: { filename: string; content: Buffer }[];
}): Promise<MailDispatchResult> {
  const templateKey = params.templateKey || "transactional";
  const idempotencyKey =
    params.idempotencyKey || buildIdempotencyKey(templateKey, params.to);
  const from =
    process.env.RESEND_FROM_EMAIL ||
    process.env.MAIL_FROM ||
    "Editorial Office <editor@bjddjournal.org>";

  try {
    const existing = await prisma.emailLog.findUnique({
      where: { idempotencyKey },
    });
    if (existing?.status === "SENT") {
      return {
        sent: true,
        configured: true,
        messageId: existing.providerMessageId ?? undefined,
        deduplicated: true,
      };
    }
  } catch {
    // Continue if EmailLog table or DB is unavailable
  }

  // Gmail needs no domain. It is used whenever both variables are set.
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (gmailUser && gmailPass) {
    const log = { recipient: params.to, subject: params.subject, templateKey, idempotencyKey };
    try {
      const transport = nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailPass },
      });
      const info = await transport.sendMail({
        from: `Zeel Journal <${gmailUser}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
        attachments: params.attachments,
      });
      await tryUpsertEmailLog({ ...log, status: "SENT", providerMessageId: info.messageId });
      return { sent: true, configured: true, messageId: info.messageId };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown Gmail error";
      console.error("[Mailer] Gmail send failed:", message);
      await tryUpsertEmailLog({ ...log, status: "FAILED", errorMessage: message });
      return { sent: false, configured: true, error: message };
    }
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    const errorMsg = "RESEND_API_KEY is not configured.";
    await tryUpsertEmailLog({
      recipient: params.to,
      subject: params.subject,
      templateKey,
      idempotencyKey,
      status: "FAILED",
      errorMessage: errorMsg,
    });

    if (process.env.NODE_ENV === "production") {
      console.error("[Mailer] Fail-closed: RESEND_API_KEY missing in production.", {
        to: params.to,
        templateKey,
      });
    } else {
      console.info("[Mailer Dev] Delivery skipped — RESEND_API_KEY unconfigured.", {
        to: params.to,
        templateKey,
      });
    }

    return {
      sent: false,
      configured: false,
      error: errorMsg,
    };
  }

  await tryUpsertEmailLog({
    recipient: params.to,
    subject: params.subject,
    templateKey,
    idempotencyKey,
    status: "QUEUED",
  });

  try {
    const resend = new Resend(resendKey);
    const { data, error } = await resend.emails.send(
      {
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        ...(params.attachments?.length
          ? {
              attachments: params.attachments.map((a) => ({
                filename: a.filename,
                content: a.content,
              })),
            }
          : {}),
      },
      {
        idempotencyKey,
      }
    );

    if (error) {
      await tryUpsertEmailLog({
        recipient: params.to,
        subject: params.subject,
        templateKey,
        idempotencyKey,
        status: "FAILED",
        errorMessage: error.message,
      });
      return {
        sent: false,
        configured: true,
        error: error.message,
      };
    }

    await tryUpsertEmailLog({
      recipient: params.to,
      subject: params.subject,
      templateKey,
      idempotencyKey,
      status: "SENT",
      providerMessageId: data?.id ?? null,
    });

    return {
      sent: true,
      configured: true,
      messageId: data?.id,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown Resend error";
    await tryUpsertEmailLog({
      recipient: params.to,
      subject: params.subject,
      templateKey,
      idempotencyKey,
      status: "FAILED",
      errorMessage: message,
    });
    return {
      sent: false,
      configured: true,
      error: message,
    };
  }
}

export async function sendSubmissionEmails(
  data: SubmissionEmailData
): Promise<MailDispatchResult> {
  const editorEmail = process.env.EDITOR_EMAIL || "editor@bjddjournal.org";
  const results = await Promise.all([
    sendSingleEmail({
      to: data.correspondingAuthorEmail,
      subject: `[${data.paperId}] Manuscript Submission Receipt — Zeel Journal`,
      html: buildAuthorReceiptHtml(data),
      templateKey: "submission_author_receipt",
      idempotencyKey: buildIdempotencyKey(
        "submission_author_receipt",
        data.correspondingAuthorEmail,
        data.paperId
      ),
    }),
    sendSingleEmail({
      to: editorEmail,
      subject: `New Submission Received: ${data.paperId} (${data.registrationId})`,
      html: buildEditorAlertHtml(data),
      templateKey: "submission_editor_alert",
      idempotencyKey: buildIdempotencyKey(
        "submission_editor_alert",
        editorEmail,
        data.paperId
      ),
    }),
  ]);

  const configured = results.every((r) => r.configured);
  const sent = results.every((r) => r.sent);
  const error = results.find((r) => r.error)?.error;
  return { sent, configured, ...(error ? { error } : {}) };
}

export async function sendStatusChangeEmail(
  data: StatusEmailData
): Promise<MailDispatchResult> {
  return sendSingleEmail({
    to: data.correspondingAuthorEmail,
    subject: `[${data.paperId}] Editorial Decision: ${data.newStatus} — Zeel Journal`,
    html: buildStatusEmailHtml(data),
    templateKey: "editorial_status_change",
    idempotencyKey: buildIdempotencyKey(
      "editorial_status_change",
      data.correspondingAuthorEmail,
      `${data.paperId}:${data.newStatus}:${Date.now()}`
    ),
  });
}

export async function sendPaymentReceiptEmail(params: {
  to: string;
  authorName: string;
  paperId: string;
  title: string;
  currency: string;
  amount: string;
  paymentId: string;
  method: string;
  invoiceNumber?: string;
  invoicePdf?: Buffer;
}): Promise<MailDispatchResult> {
  const html = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #0F2942; color: #ffffff; padding: 18px 24px; border-bottom: 4px solid #C88A1E;">
        <h2 style="margin: 0; font-size: 18px;">APC Payment Receipt — Confirmed</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #e2e8f0;">ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal)</p>
      </div>
      <div style="padding: 22px; background-color: #ffffff; font-size: 14px;">
        <p>Dear <strong>${escapeHtml(params.authorName)}</strong>,</p>
        <p>We have received and verified your Paper Processing Charge (APC) payment.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 14px 0;">
          ${params.invoiceNumber ? `<tr><td style="padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Invoice Number</td><td style="padding: 8px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: bold;">${escapeHtml(params.invoiceNumber)}</td></tr>` : ""}
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Paper ID</td><td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(params.paperId)}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Payment ID</td><td style="padding: 8px; border: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(params.paymentId)}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Amount Paid</td><td style="padding: 8px; border: 1px solid #e2e8f0; color: #0D7A5F; font-weight: bold;">${escapeHtml(params.currency)} ${escapeHtml(params.amount)}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Method</td><td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(params.method)}</td></tr>
        </table>
        <p style="font-size: 13px; color: #475569;">Please ensure your signed Copyright Transfer and Undertaking forms are emailed to editor@bjddjournal.org if not already submitted.</p>
      </div>
    </div>
  `;

  return sendSingleEmail({
    to: params.to,
    subject: `[${params.paperId}] APC Payment Receipt${params.invoiceNumber ? ` (${params.invoiceNumber})` : ""} — Zeel Journal`,
    html,
    templateKey: "apc_payment_receipt",
    idempotencyKey: buildIdempotencyKey(
      "apc_payment_receipt",
      params.to,
      `${params.paperId}:${params.paymentId}`
    ),
    ...(params.invoicePdf && params.invoiceNumber
      ? {
          attachments: [
            {
              filename: `${params.invoiceNumber}.pdf`,
              content: params.invoicePdf,
            },
          ],
        }
      : {}),
  });
}

/** Emails the corresponding author about their paper. A mail failure never breaks the admin action. */
export async function notifyAuthor(submissionId: string, event: string, message: string) {
  try {
    const sub = await prisma.submission.findUnique({
      where: { id: submissionId },
      select: { paperId: true, authors: { where: { isCorresponding: true }, take: 1 } },
    });
    const to = sub?.authors[0]?.email;
    if (!sub || !to) return;
    await sendSingleEmail({
      to,
      subject: `[${sub.paperId}] ${event} - Zeel Journal`,
      html: `<p>Dear Author,</p><p>${message}</p><p>Paper ID: <strong>${sub.paperId}</strong></p>`,
      templateKey: "author_update",
      idempotencyKey: `author-${submissionId}-${Date.now()}`,
    });
  } catch (error) {
    console.error("Author email failed:", error);
  }
}
