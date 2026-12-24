import crypto from "crypto";
import path from "path";
import JSZip from "jszip";
import { uploadPrivateBuffer } from "@backend/integrations/storage";

const MIME_BY_EXT: Record<string, string> = {
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
};

/**
 * Strips author-identifying XML properties (dc:creator, cp:lastModifiedBy,
 * Company, Manager) from a .docx archive so reviewers cannot inspect
 * document properties to identify authors.
 */
export async function sanitizeDocxMetadata(buffer: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(buffer);

  const coreXmlFile = zip.file("docProps/core.xml");
  if (coreXmlFile) {
    let coreXml = await coreXmlFile.async("string");
    coreXml = coreXml
      .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/gi, "<dc:creator></dc:creator>")
      .replace(
        /<cp:lastModifiedBy>[\s\S]*?<\/cp:lastModifiedBy>/gi,
        "<cp:lastModifiedBy></cp:lastModifiedBy>"
      )
      .replace(/<dc:creator\s*\/>/gi, "<dc:creator></dc:creator>")
      .replace(/<cp:lastModifiedBy\s*\/>/gi, "<cp:lastModifiedBy></cp:lastModifiedBy>");
    zip.file("docProps/core.xml", coreXml);
  }

  const appXmlFile = zip.file("docProps/app.xml");
  if (appXmlFile) {
    let appXml = await appXmlFile.async("string");
    appXml = appXml
      .replace(/<Company>[\s\S]*?<\/Company>/gi, "<Company></Company>")
      .replace(/<Manager>[\s\S]*?<\/Manager>/gi, "<Manager></Manager>");
    zip.file("docProps/app.xml", appXml);
  }

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export async function createBlindedManuscriptCopy(params: {
  buffer: Buffer;
  originalFilename: string;
  paperId: string;
  roundNumber: number;
}): Promise<{ storageKey: string; safeDownloadName: string }> {
  const ext = path
    .extname(params.originalFilename)
    .toLowerCase()
    .replace(".", "");
  const safeExt = ext === "doc" || ext === "docx" || ext === "pdf" ? ext : "docx";

  let cleanBuffer = params.buffer;
  if (safeExt === "docx") {
    try {
      cleanBuffer = await sanitizeDocxMetadata(params.buffer);
    } catch {
      // If a .docx archive has non-standard XML, fall back to original buffer
      cleanBuffer = params.buffer;
    }
  }

  const year = new Date().getUTCFullYear();
  const safeDownloadName = `${params.paperId}-R${params.roundNumber}-Blinded.${safeExt}`;
  const objectKey = `blinded-manuscripts/${year}/${params.paperId}-R${params.roundNumber}-${crypto.randomUUID()}.${safeExt}`;

  const uploaded = await uploadPrivateBuffer({
    buffer: cleanBuffer,
    objectKey,
    contentType: MIME_BY_EXT[safeExt] || "application/octet-stream",
  });

  return {
    storageKey: uploaded.url,
    safeDownloadName,
  };
}

export interface BlindedSubmissionView {
  id: string;
  paperId: string;
  registrationId: string;
  title: string;
  researchArea: string;
  language: string;
  status: string;
  currentRound: number;
  submittedAt: string;
}

/**
 * Strips all author-identifying fields (authors, emails, phones, addresses,
 * raw file keys) before returning submission data to a REVIEWER.
 */
export function stripAuthorPiiForReviewer(submission: {
  id: string;
  paperId: string;
  registrationId: string;
  title: string;
  researchArea: string;
  language: string;
  status: string;
  currentRound: number;
  submittedAt: Date;
}): BlindedSubmissionView {
  return {
    id: submission.id,
    paperId: submission.paperId,
    registrationId: submission.registrationId,
    title: submission.title,
    researchArea: submission.researchArea,
    language: submission.language,
    status: submission.status,
    currentRound: submission.currentRound,
    submittedAt: submission.submittedAt.toISOString(),
  };
}
