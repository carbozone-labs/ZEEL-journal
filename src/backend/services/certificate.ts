import fs from "fs/promises";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";

export interface CertificatePayload {
  certificateId: string;
  certificateType?: "AUTHOR" | "REVIEWER" | "EDITOR";
  journalTitle: string;
  issnOnline: string;
  issnPrint: string;
  authorName: string;
  authorDesignation: string;
  authorInstitution: string;
  articleTitle: string;
  volumeNumber: number;
  issueNumber: number;
  periodLabel: string;
  paperId: string;
  registrationId: string | null;
  doi: string | null;
  publishedAt: Date;
  verificationUrl: string;
}

/**
 * Signatories printed at the bottom of every certificate (left to right).
 * Edit a designation here and all certificates (old and new) update, because
 * PDFs are rendered on demand.
 */
export const CERTIFICATE_SIGNATORIES: { name: string; designation: string }[] = [
  { name: "Dr. Sanket Lodha", designation: "Editor-in-Chief, Zeel Journal" },
];

export function formatSequentialCertificateNumber(
  year: number,
  seq: number
): string {
  return `CERT-${year}-${String(seq).padStart(5, "0")}`;
}

export function deriveCertificateId(paperId: string): string {
  const match = paperId.match(/(\d{4})-(\d+)/);
  if (match) {
    return `CERT-${match[1]}-${match[2].padStart(5, "0")}`;
  }
  return `CERT-${new Date().getFullYear()}-${paperId.replace(/[^A-Z0-9]/gi, "")}`;
}

async function tryLoadFont(fileName: string): Promise<Uint8Array | null> {
  try {
    const fontPath = path.join(process.cwd(), "public", "fonts", fileName);
    const bytes = await fs.readFile(fontPath);
    return new Uint8Array(bytes);
  } catch {
    return null;
  }
}

function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function wrapLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    let width = 0;
    try {
      width = font.widthOfTextAtSize(candidate, fontSize);
    } catch {
      width = candidate.length * fontSize * 0.55;
    }

    if (width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generatePublicationCertificatePdf(
  data: CertificatePayload
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const page = pdfDoc.addPage([841.89, 595.28]);
  const { width, height } = page.getSize();

  // Artwork lives in public/certificate-templates; only the text is drawn here.
  const isAuthor = (data.certificateType ?? "AUTHOR") === "AUTHOR";
  const artwork = await fs.readFile(
    path.join(process.cwd(), "public", "certificate-templates", isAuthor ? "author.jpg" : "reviewer.jpg")
  );
  page.drawImage(await pdfDoc.embedJpg(artwork), { x: 0, y: 0, width, height });

  const devanagariBytes = await tryLoadFont("NotoSansDevanagari-Regular.ttf");
  const devanagari = devanagariBytes ? await pdfDoc.embedFont(devanagariBytes) : null;
  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  const black = rgb(0.08, 0.06, 0.04);
  const brown = rgb(0.42, 0.29, 0.14);
  const white = rgb(1, 1, 1);

  // Positions are given in pixels of the 1308 x 924 design, measured from the top.
  const S = width / 1308;
  const draw = (
    raw: string,
    cx: number,
    top: number,
    size: number,
    font: PDFFont = serif,
    color = black,
    maxWidth = 880
  ) => {
    let text = raw;
    let used = font;
    if (containsDevanagari(raw) && devanagari) used = devanagari;
    try {
      used.widthOfTextAtSize(text, 10);
    } catch {
      text = raw.replace(/[^\x20-\x7E]/g, "?");
      used = font;
    }
    let pt = size * S;
    // Shrink long names and titles so they stay inside the artwork.
    const measured = used.widthOfTextAtSize(text, pt);
    if (measured > maxWidth * S) pt *= (maxWidth * S) / measured;
    page.drawText(text, {
      x: cx * S - used.widthOfTextAtSize(text, pt) / 2,
      y: height - top * S,
      size: pt,
      font: used,
      color,
    });
  };

  const hasArticle = data.paperId !== data.certificateId;
  const date = data.publishedAt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const titleLines = wrapLines(data.articleTitle, italic, 22 * S, 840 * S).slice(0, 2);
  const issn = `ISSN (O): ${data.issnOnline}  |  ISSN (P): ${data.issnPrint}`;
  const qr = await pdfDoc.embedPng(
    await QRCode.toBuffer(data.verificationUrl, { type: "png", width: 220, margin: 1 })
  );
  const drawQr = (left: number, top: number, size: number) =>
    page.drawImage(qr, {
      x: left * S,
      y: height - (top + size) * S,
      width: size * S,
      height: size * S,
    });

  const [chief] = CERTIFICATE_SIGNATORIES;
  const signatures = (leftX: number, top: number, color = black) => {
    draw(chief.name, leftX, top, 23, bold, color, 250);
    draw(chief.designation, leftX, top + 25, 19, serif, black, 250);
  };

  if (isAuthor) {
    draw(data.authorName, 654, 435, 62, bold, brown);
    draw(`for publishing the peer-reviewed research paper in ${data.journalTitle}`, 654, 488, 24, italic);
    titleLines.forEach((line, i) => draw(line, 654, 520 + i * 27, 23, bold, brown));
    draw(
      `Volume ${data.volumeNumber}, Issue ${data.issueNumber} (${data.periodLabel})  |  Paper ID: ${data.paperId}  |  ${date}`,
      654, 580, 18
    );
    draw(data.doi ? `${issn}  |  DOI: ${data.doi}` : issn, 654, 604, 16);
    signatures(341, 737, brown);
    drawQr(1110, 607, 88);
    draw("Certificate ID", 210, 660, 16);
    draw(data.certificateId, 210, 682, 18, bold, brown, 220);
  } else {
    const heading = data.certificateType === "EDITOR" ? "Editorial Board Certificate" : "Certificate of Peer Review";
    draw(data.journalTitle, 654, 108, 30, serif, white, 620);
    draw(heading, 654, 160, 44, bold, white, 620);
    draw(data.certificateType === "EDITOR" ? "Editor Recognition" : "Reviewer Certificate", 654, 382, 80, bold);
    draw("This Certificate is Proudly Presented to", 654, 440, 19);
    draw(data.authorName, 654, 525, 66, italic, black, 620);
    draw(
      data.certificateType === "EDITOR"
        ? "In recognition of valuable service on the Editorial Board of"
        : "In recognition of valuable contribution as a peer reviewer for",
      654, 595, 20
    );
    draw(data.journalTitle, 654, 622, 20, bold);
    if (hasArticle) draw(titleLines.join(" "), 654, 650, 18, italic, black, 640);
    draw(`Presented on ${date}`, 654, 678, 18);
    draw(`${issn}  |  Certificate ID: ${data.certificateId}`, 654, 712, 14);
    signatures(386, 772);
    drawQr(1100, 400, 90);
  }

  return pdfDoc.save();
}
