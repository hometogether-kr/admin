import { z } from "zod";
import { userIdSchema } from "./contracts";

export const memberAuditReasonSchema = z.enum([
  "MEMBER_INQUIRY",
  "PRIVACY_REQUEST",
  "CONNECTION_REVIEW",
]);
export type MemberAuditReason = z.infer<typeof memberAuditReasonSchema>;

export const memberAuditReasonLabels = {
  MEMBER_INQUIRY: "회원 문의",
  PRIVACY_REQUEST: "개인정보 처리 요청",
  CONNECTION_REVIEW: "연결 상태 확인",
} as const satisfies Record<MemberAuditReason, string>;

const connectionStatus = z.enum(["UNCONNECTED", "PENDING", "CONNECTED"]);
const memberInformation = z.object({
  id: userIdSchema,
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  joinedAt: z.iso.datetime(),
});

export const memberPageSchema = z.strictObject({
  items: z.array(memberInformation.extend({ connectionStatus }).strict()),
  total: z.number().int().nonnegative(),
  page: z.number().int().min(1).max(10_000),
  limit: z.number().int().min(1).max(100),
});
export type MemberPage = z.infer<typeof memberPageSchema>;

const memberLink = z.strictObject({
  id: z.uuid(),
  customerId: z.uuid(),
  approvedAt: z.iso.datetime(),
});
const fieldCheck = z.enum(["MISSING", "MATCHED", "DIFFERENT"]);
const serviceConsent = z.strictObject({
  key: z.string(),
  version: z.string(),
  required: z.boolean(),
  agreed: z.boolean(),
  agreedAt: z.iso.datetime().nullable(),
  recordedAt: z.iso.datetime(),
});
const consentEvidence = z.strictObject({
  kind: z.string(),
  key: z.string(),
  version: z.string(),
  decision: z.enum(["AGREED", "DECLINED", "WITHDRAWN"]),
  occurredAt: z.iso.datetime(),
  observedAt: z.iso.datetime(),
});
export const memberDetailSchema = memberInformation
  .extend({
    connectedAt: z.iso.datetime().nullable(),
    checkedAt: z.iso.datetime().nullable(),
    policyVersion: z.string().nullable(),
    grantedScopes: z.array(z.string()).nullable(),
    ageCheckedAt: z.iso.datetime().nullable(),
    birthYear: z.number().int().nullable(),
    gender: z.enum(["female", "male"]).nullable(),
    nameCheck: fieldCheck,
    emailCheck: fieldCheck,
    phoneCheck: fieldCheck,
    emailValid: z.boolean().nullable(),
    emailVerified: z.boolean().nullable(),
    consents: z.array(serviceConsent),
    evidence: z.array(consentEvidence),
    operatingCustomerLinks: z.array(memberLink),
  })
  .strict();
export type MemberDetail = z.infer<typeof memberDetailSchema>;

export const memberLinkRequestListSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      userId: userIdSchema,
      createdAt: z.iso.datetime(),
    }),
  ),
});
export const memberLinkCandidatesSchema = z.strictObject({
  canApprove: z.boolean(),
  candidates: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      linked: z.boolean(),
    }),
  ),
});

export const memberCorrectionReasonSchema = z.enum([
  "MEMBER_CORRECTION",
  "IDENTITY_REVIEW",
]);
export const memberUnlinkReasonSchema = z.enum([
  "INCORRECT_MATCH",
  "MEMBER_REQUEST",
]);
export const memberVerificationMethodSchema = z.enum([
  "EXISTING_CONTACT_AND_CONTRACT",
  "EXISTING_CONTACT_AND_CONSULTATION",
]);

const optionalInput = (schema: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .pipe(z.union([z.literal(""), schema]))
    .transform((value) => (value === "" ? undefined : value));

export const memberCorrectionSchema = z
  .strictObject({
    userId: userIdSchema,
    reason: memberCorrectionReasonSchema,
    verificationId: z.uuid(),
    name: optionalInput(z.string().max(100)),
    email: optionalInput(z.email().max(320)),
    phone: optionalInput(
      z
        .string()
        .max(32)
        .regex(/^\+[1-9][0-9 -]*$/u)
        .refine((value) =>
          /^\+[1-9][0-9]{6,14}$/u.test(value.replace(/[ -]/g, "")),
        ),
    ),
  })
  .refine(({ name, email, phone }) => Boolean(name || email || phone));

export const memberGenderDeletionSchema = z.strictObject({
  userId: userIdSchema,
  requestId: z.uuid(),
});
export const memberLinkApprovalSchema = z.strictObject({
  linkRequestId: z.uuid(),
  customerId: z.uuid(),
  verificationId: z.uuid(),
  consentRecordId: z.uuid(),
  verificationMethod: memberVerificationMethodSchema,
});
export const memberUnlinkSchema = z.strictObject({
  linkId: z.uuid(),
  userId: userIdSchema,
  reason: memberUnlinkReasonSchema,
});

export function parseMemberSearch(input: {
  keyword?: string | string[];
  page?: string | string[];
}) {
  const keyword =
    typeof input.keyword === "string" ? input.keyword.trim().slice(0, 100) : "";
  const page =
    typeof input.page === "string" && /^\d+$/u.test(input.page)
      ? Number(input.page)
      : 1;
  return {
    keyword,
    page: Number.isSafeInteger(page) ? Math.min(10_000, Math.max(1, page)) : 1,
    limit: 20,
  };
}
