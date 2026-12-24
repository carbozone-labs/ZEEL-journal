import fs from "fs/promises";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { uploadPrivateBuffer } from "@backend/integrations/storage";

export interface InvoicePayload {
  invoiceNumber: string;
  journalTitle: string;
  publisherAddress: string;
  contactEmail: string;
  issnOnline: string;
  paperId: string;
  registrationId: string;
  paperTitle: string;
  authorName: string;
  authorInstitution: string;
  currency: "INR" | "USD";
  amount: string;
  paymentMode: string;
  transactionId: string;
  statusLabel: "PAID" | "REFUNDED" | "PARTIALLY_REFUNDED";
  issuedAt: Date;
}

export function formatInvoiceNumber(year: number, seq: number): string {
  return `INV-${year}-${String(seq).padStart(5, "0")}`;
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

export async function generateApcInvoicePdf(
  data: InvoicePayload
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Portrait
  const { width, height } = page.getSize();

  const navy = rgb(15 / 255, 41 / 255, 66 / 255);
  const gold = rgb(200 / 255, 138 / 255, 30 / 255);
  const emerald = rgb(13 / 255, 122 / 255, 95 / 255);
  const slate = rgb(71 / 255, 85 / 255, 105 / 255);
  const border = rgb(203 / 255, 213 / 255, 225 / 255);

  const notoBytes = await tryLoadFont("NotoSans-Regular.ttf");
  const notoBoldBytes = await tryLoadFont("NotoSans-Bold.ttf");

  const regular = notoBytes
    ? await pdfDoc.embedFont(notoBytes)
    : await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = notoBoldBytes
    ? await pdfDoc.embedFont(notoBoldBytes)
    : await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const drawSafe = (
    text: string,
    opts: {
      x: number;
      y: number;
      size: number;
      color: ReturnType<typeof rgb>;
      isBold?: boolean;
    }
  ) => {
    const font = opts.isBold ? bold : regular;
    try {
      page.drawText(text, {
        x: opts.x,
        y: opts.y,
        size: opts.size,
        font,
        color: opts.color,
      });
    } catch {
      const ascii = text.replace(/[^\x20-\x7E]/g, "?");
      page.drawText(ascii, {
        x: opts.x,
        y: opts.y,
        size: opts.size,
        font,
        color: opts.color,
      });
    }
  };

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 115,
    width,
    height: 115,
    color: navy,
  });
  page.drawRectangle({
    x: 0,
    y: height - 119,
    width,
    height: 4,
    color: gold,
  });

  drawSafe(data.journalTitle.toUpperCase(), {
    x: 42,
    y: height - 48,
    size: 13,
    color: rgb(1, 1, 1),
    isBold: true,
  });
  drawSafe(`ISSN (Online): ${data.issnOnline}  |  ${data.contactEmail}`, {
    x: 42,
    y: height - 68,
    size: 9.5,
    color: gold,
    isBold: true,
  });
  drawSafe(data.publisherAddress, {
    x: 42,
    y: height - 86,
    size: 8.5,
    color: rgb(226 / 255, 232 / 255, 240 / 255),
  });

  // Title & Status
  drawSafe("APC PAYMENT RECEIPT / INVOICE", {
    x: 42,
    y: height - 160,
    size: 18,
    color: navy,
    isBold: true,
  });

  const statusColor =
    data.statusLabel === "PAID" ? emerald : rgb(185 / 255, 28 / 255, 28 / 255);
  drawSafe(`STATUS: ${data.statusLabel}`, {
    x: width - 175,
    y: height - 158,
    size: 11,
    color: statusColor,
    isBold: true,
  });

  // Invoice Metadata Box
  page.drawRectangle({
    x: 42,
    y: height - 275,
    width: width - 84,
    height: 92,
    borderColor: border,
    borderWidth: 1,
    color: rgb(248 / 255, 250 / 255, 252 / 255),
  });

  drawSafe(`Invoice Number: ${data.invoiceNumber}`, {
    x: 56,
    y: height - 205,
    size: 10.5,
    color: navy,
    isBold: true,
  });
  drawSafe(`Issued At: ${data.issuedAt.toISOString().replace("T", " ").slice(0, 19)} UTC`, {
    x: 320,
    y: height - 205,
    size: 9.5,
    color: slate,
  });
  drawSafe(`Paper ID: ${data.paperId}`, {
    x: 56,
    y: height - 227,
    size: 10,
    color: navy,
    isBold: true,
  });
  drawSafe(`Registration ID: ${data.registrationId}`, {
    x: 320,
    y: height - 227,
    size: 10,
    color: slate,
  });
  drawSafe(`Billed To: ${data.authorName}`, {
    x: 56,
    y: height - 249,
    size: 10,
    color: navy,
    isBold: true,
  });
  drawSafe(`Institution: ${data.authorInstitution.slice(0, 62)}`, {
    x: 56,
    y: height - 265,
    size: 9,
    color: slate,
  });

  // Itemized Table
  const tableTop = height - 315;
  page.drawRectangle({
    x: 42,
    y: tableTop - 28,
    width: width - 84,
    height: 28,
    color: navy,
  });
  drawSafe("DESCRIPTION", {
    x: 56,
    y: tableTop - 18,
    size: 9.5,
    color: rgb(1, 1, 1),
    isBold: true,
  });
  drawSafe("AMOUNT", {
    x: width - 140,
    y: tableTop - 18,
    size: 9.5,
    color: rgb(1, 1, 1),
    isBold: true,
  });

  page.drawRectangle({
    x: 42,
    y: tableTop - 110,
    width: width - 84,
    height: 82,
    borderColor: border,
    borderWidth: 1,
  });

  drawSafe("Article Processing Charge (APC) — Open-Access Publication & E-Certificate", {
    x: 56,
    y: tableTop - 52,
    size: 10,
    color: navy,
    isBold: true,
  });
  drawSafe(`Manuscript: ${data.paperTitle.slice(0, 74)}`, {
    x: 56,
    y: tableTop - 72,
    size: 9,
    color: slate,
  });
  drawSafe(
    `Mode: ${data.paymentMode}   |   Transaction Ref: ${data.transactionId}`,
    {
      x: 56,
      y: tableTop - 92,
      size: 9,
      color: slate,
    }
  );

  const formattedAmount =
    data.currency === "INR" ? `INR ${data.amount}` : `USD $${data.amount}`;
  drawSafe(formattedAmount, {
    x: width - 140,
    y: tableTop - 54,
    size: 11,
    color: emerald,
    isBold: true,
  });

  // Total Row
  page.drawRectangle({
    x: 42,
    y: tableTop - 144,
    width: width - 84,
    height: 34,
    color: rgb(232 / 255, 245 / 255, 241 / 255),
    borderColor: emerald,
    borderWidth: 1,
  });
  drawSafe("TOTAL AMOUNT", {
    x: 56,
    y: tableTop - 131,
    size: 10.5,
    color: navy,
    isBold: true,
  });
  drawSafe(formattedAmount, {
    x: width - 140,
    y: tableTop - 131,
    size: 12,
    color: emerald,
    isBold: true,
  });

  // Footer
  drawSafe(
    "This is a computer-generated academic APC receipt issued by Zeel Journal Editorial Office.",
    {
      x: 42,
      y: 65,
      size: 8.5,
      color: slate,
    }
  );

  return pdfDoc.save();
}

export async function uploadInvoicePdfToR2(
  pdfBytes: Uint8Array,
  invoiceNumber: string
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const uploaded = await uploadPrivateBuffer({
    buffer: Buffer.from(pdfBytes),
    objectKey: `invoices/${year}/${invoiceNumber}.pdf`,
    contentType: "application/pdf",
  });
  return uploaded.url;
}
