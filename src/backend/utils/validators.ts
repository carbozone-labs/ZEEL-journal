import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(3000),
});

export function isAllCapsText(value: string): boolean {
  const hasCasedLetters = /[a-zA-Z]/.test(value);
  if (!hasCasedLetters) return false;
  return value === value.toUpperCase() && value !== value.toLowerCase();
}

const ALLOWED_TITLE_REGEX = /^[\p{L}\p{M}\p{N}\s.,:;'"!?()\-–—/&+]+$/u;

export const submissionAuthorSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .refine((val) => !isAllCapsText(val), {
      message: "Author name must not be in ALL-CAPS.",
    }),
  designation: z.string().trim().min(2).max(120),
  institution: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(160),
  mobile: z.string().trim().regex(/^\d{10}$/),
});

export const submissionPayloadSchema = z.object({
  previousPaperId: z.string().trim().max(40).optional().or(z.literal("")),
  title: z
    .string()
    .trim()
    .min(10)
    .max(350)
    .refine((val) => ALLOWED_TITLE_REGEX.test(val))
    .refine((val) => !isAllCapsText(val)),
  researchArea: z.string().trim().min(2).max(120),
  language: z.enum(["English", "Hindi", "Marathi"]),
  authors: z.array(submissionAuthorSchema).min(1).max(12),
  addressLine1: z.string().trim().min(4).max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^\d{6}$/),
  declarationsAccepted: z.boolean().refine((val) => val === true),
  fundingStatement: z.string().trim().max(1500).optional().or(z.literal("")),
  ethicsApproval: z.string().trim().max(1500).optional().or(z.literal("")),
  conflictOfInterest: z.string().trim().max(1500).optional().or(z.literal("")),
  dataAvailability: z.string().trim().max(1500).optional().or(z.literal("")),
  aiUseDisclosure: z.string().trim().max(1500).optional().or(z.literal("")),
  captchaToken: z.string().min(10),
  captchaAnswer: z.string().trim().min(1),
});

export const editorialApplySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  designation: z.string().trim().min(2).max(120),
  institution: z.string().trim().min(2).max(200),
  specialization: z.string().trim().min(2).max(180),
  orcidOrScholarUrl: z.string().trim().url().optional().or(z.literal("")),
  message: z.string().trim().min(10).max(2000),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password is required."),
});

export const userRegisterSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120)
    .refine((val) => !isAllCapsText(val), {
      message: "Full name must not be in ALL-CAPS.",
    }),
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Mobile number must be exactly 10 digits.")
    .optional()
    .or(z.literal("")),
  designation: z.string().trim().max(120).optional().or(z.literal("")),
  institution: z.string().trim().max(200).optional().or(z.literal("")),
});

export const userLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password is required."),
});

export const userSubmitUtrSchema = z.object({
  submissionId: z.string().uuid("Invalid submission ID."),
  currency: z.enum(["INR", "USD"]),
  includeDoi: z.boolean().default(false),
  paymentMethod: z.enum(["UPI", "BANK_TRANSFER", "GPAY_PHONEPE_PAYTM"]),
  transactionRef: z
    .string()
    .trim()
    .min(6, "Enter a valid UTR / Transaction Reference ID (min 6 chars).")
    .max(120),
  receiptNotes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const reviewSubmitSchema = z.object({
  recommendation: z.enum([
    "ACCEPT",
    "MINOR_REVISION",
    "MAJOR_REVISION",
    "REJECT",
  ]),
  comments: z
    .string()
    .trim()
    .min(10, "Review comments must be at least 10 characters.")
    .max(5000),
});

export const statusUpdateSchema = z.object({
  status: z.enum([
    "SUBMITTED",
    "UNDER_REVIEW",
    "REVISION_REQUIRED",
    "ACCEPTED",
    "REJECTED",
    "PUBLISHED",
  ]),
  remarks: z.string().trim().max(2000).optional(),
});

export const paymentVerifySchema = z.object({
  currency: z.enum(["INR", "USD"]),
  amount: z.coerce.number().positive(),
  transactionRef: z.string().trim().max(120).optional().or(z.literal("")),
  paymentStatus: z.enum(["PENDING", "VERIFIED"]),
  copyrightFormReceived: z.boolean(),
  undertakingFormReceived: z.boolean(),
});

export const publishArticleSchema = z.object({
  issueId: z.string().uuid("Select a valid target issue."),
  serialNumber: z.coerce.number().int().positive(),
  abstract: z.string().trim().min(30, "Final abstract is required."),
  keywords: z.string().trim().min(2, "Enter comma-separated keywords."),
  pageRange: z.string().trim().max(30).optional().or(z.literal("")),
  doi: z.string().trim().max(120).optional().or(z.literal("")),
});
