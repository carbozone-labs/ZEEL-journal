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

  const navy = rgb(15 / 255, 41 / 255, 66 / 255);
  const gold = rgb(200 / 255, 138 / 255, 30 / 255);
  const emerald = rgb(13 / 255, 122 / 255, 95 / 255);
  const slate = rgb(71 / 255, 85 / 255, 105 / 255);
  const surface = rgb(248 / 255, 250 / 255, 252 / 255);

  const notoBytes = await tryLoadFont("NotoSans-Regular.ttf");
  const notoBoldBytes = await tryLoadFont("NotoSans-Bold.ttf");
  const devanagariBytes = await tryLoadFont("NotoSansDevanagari-Regular.ttf");

  const regularFont = notoBytes
    ? await pdfDoc.embedFont(notoBytes)
    : await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = notoBoldBytes
    ? await pdfDoc.embedFont(notoBoldBytes)
    : await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const devanagariFont = devanagariBytes
    ? await pdfDoc.embedFont(devanagariBytes)
    : regularFont;

  const pickFont = (text: string, preferBold = false): PDFFont => {
    if (containsDevanagari(text)) return devanagariFont;
    return preferBold ? boldFont : regularFont;
  };

  const safeDrawText = (
    text: string,
    opts: {
      x: number;
      y: number;
      size: number;
      color: ReturnType<typeof rgb>;
      bold?: boolean;
    }
  ) => {
    const font = pickFont(text, opts.bold);
    try {
      page.drawText(text, {
        x: opts.x,
        y: opts.y,
        size: opts.size,
        font,
        color: opts.color,
      });
    } catch {
      const asciiFallback = text.replace(/[^\x20-\x7E]/g, "?");
      page.drawText(asciiFallback, {
        x: opts.x,
        y: opts.y,
        size: opts.size,
        font: opts.bold ? boldFont : regularFont,
        color: opts.color,
      });
    }
  };

  page.drawRectangle({ x: 0, y: 0, width, height, color: surface });
  page.drawRectangle({
    x: 20,
    y: 20,
    width: width - 40,
    height: height - 40,
    borderColor: navy,
    borderWidth: 4,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: width - 60,
    height: height - 60,
    borderColor: gold,
    borderWidth: 1.5,
  });

  page.drawRectangle({
    x: 30,
    y: height - 115,
    width: width - 60,
    height: 85,
    color: navy,
  });

  safeDrawText(data.journalTitle.toUpperCase(), {
    x: 52,
    y: height - 65,
    size: 16,
    color: rgb(1, 1, 1),
    bold: true,
  });

  safeDrawText(
    `Open-Access • Double-Blind Peer-Reviewed | ISSN (O): ${data.issnOnline} | ISSN (P): ${data.issnPrint}`,
    {
      x: 52,
      y: height - 88,
      size: 10,
      color: gold,
      bold: true,
    }
  );

  safeDrawText(`Certificate ID: ${data.certificateId}`, {
    x: width - 255,
    y: height - 88,
    size: 10,
    color: rgb(1, 1, 1),
    bold: true,
  });

  const certHeading =
    data.certificateType === "REVIEWER"
      ? "CERTIFICATE OF PEER REVIEW"
      : data.certificateType === "EDITOR"
        ? "EDITORIAL BOARD CERTIFICATE"
        : "CERTIFICATE OF PUBLICATION";

  safeDrawText(certHeading, {
    x: 215,
    y: height - 160,
    size: 24,
    color: navy,
    bold: true,
  });

  page.drawLine({
    start: { x: 260, y: height - 170 },
    end: { x: 580, y: height - 170 },
    thickness: 2,
    color: gold,
  });

  safeDrawText("This is to certify that", {
    x: 355,
    y: height - 200,
    size: 12,
    color: slate,
  });

  safeDrawText(data.authorName, {
    x: 60,
    y: height - 235,
    size: 20,
    color: emerald,
    bold: true,
  });

  safeDrawText(`${data.authorDesignation}, ${data.authorInstitution}`, {
    x: 60,
    y: height - 258,
    size: 12,
    color: slate,
  });

  safeDrawText(
    "has successfully published an original peer-reviewed research paper titled:",
    {
      x: 60,
      y: height - 290,
      size: 11,
      color: slate,
    }
  );

  const titleFont = pickFont(data.articleTitle, true);
  const titleLines = wrapLines(data.articleTitle, titleFont, 14, width - 240);
  let cursorY = height - 318;
  for (const line of titleLines.slice(0, 3)) {
    safeDrawText(line, {
      x: 60,
      y: cursorY,
      size: 14,
      color: navy,
      bold: true,
    });
    cursorY -= 20;
  }

  const metaY = 170;
  safeDrawText(
    `Published in: Volume ${data.volumeNumber}, Issue ${data.issueNumber} (${data.periodLabel})`,
    { x: 60, y: metaY, size: 11, color: navy, bold: true }
  );
  safeDrawText(
    `Paper ID: ${data.paperId}   |   ${data.registrationId ? `Registration ID: ${data.registrationId}   |   ` : ""}Date: ${data.publishedAt
      .toISOString()
      .slice(0, 10)}`,
    { x: 60, y: metaY - 22, size: 10.5, color: slate }
  );
  if (data.doi) {
    safeDrawText(`DOI: https://doi.org/${data.doi}`, {
      x: 60,
      y: metaY - 42,
      size: 10.5,
      color: emerald,
      bold: true,
    });
  }

  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    type: "png",
    width: 110,
    margin: 1,
    color: { dark: "#0F2942", light: "#FFFFFF" },
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  page.drawImage(qrImage, {
    x: width - 165,
    y: 95,
    width: 105,
    height: 105,
  });
  safeDrawText("Scan to Verify", {
    x: width - 148,
    y: 80,
    size: 9,
    color: slate,
    bold: true,
  });

  // Signatory blocks (two columns, left of the QR code)
  CERTIFICATE_SIGNATORIES.forEach((sig, i) => {
    const x = 60 + i * 250;
    page.drawLine({
      start: { x, y: 82 },
      end: { x: x + 210, y: 82 },
      thickness: 1,
      color: navy,
    });
    safeDrawText(sig.name, {
      x: x + 5,
      y: 65,
      size: 11,
      color: navy,
      bold: true,
    });
    safeDrawText(sig.designation, {
      x: x + 5,
      y: 50,
      size: 9.5,
      color: gold,
      bold: true,
    });
  });

  return pdfDoc.save();
}
