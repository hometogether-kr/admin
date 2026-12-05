import { z } from "zod";
import type { AdminDataActionResult } from "@/lib/actions/result";
import type { StudentApplicationDetail } from "@/lib/api/operation-schemas";
import { queryHref, type SearchParams } from "@/features/operation/query-state";

export const APPLICATION_PATH = "/operation/applications";
export const applicationHref = (id: string) =>
  `${APPLICATION_PATH}/${id.toLowerCase()}`;
export const processingLabels = {
  received: "접수",
  contracted: "계약 확정",
  closed: "이탈",
} as const;
export const applicationLinkLabels = {
  pending: "연결 대기",
  review: "연결 검토",
  linked: "고객 연결",
} as const;
export const metadataFields = [
  "guardianPhone",
  "guardianRelation",
  "school",
  "acquisitionSource",
] as const;
export type MetadataField = (typeof metadataFields)[number];
export const metadataLabels: Record<MetadataField, string> = {
  guardianPhone: "보호자 연락처",
  guardianRelation: "보호자 관계",
  school: "학교",
  acquisitionSource: "유입 경로",
};
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(100000));
const querySchema = z.object({
  page: positive.catch(1),
  limit: positive.pipe(z.number().max(100)).catch(20),
  processingStatus: z
    .enum(["received", "contracted", "closed"])
    .optional()
    .catch(undefined),
  linkStatus: z
    .enum(["pending", "review", "linked"])
    .optional()
    .catch(undefined),
  name: z.string().trim().min(1).max(100).optional().catch(undefined),
  phone: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{1,32}$/))
    .optional()
    .catch(undefined),
});
export type ApplicationQuery = z.output<typeof querySchema>;
export function parseApplicationQuery(params: SearchParams): ApplicationQuery {
  const parsed = querySchema.parse(params);
  return Object.fromEntries(
    Object.entries(parsed).filter(([, v]) => v !== undefined),
  ) as ApplicationQuery;
}
export const applicationListHref = (query: ApplicationQuery) =>
  queryHref(APPLICATION_PATH, query);
const timestamp = z.iso.datetime({ offset: true });
export const applicationListSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      source: z.string(),
      submittedAt: timestamp,
      applicantName: z.string(),
      phone: z.string(),
      school: z.string().nullable(),
      linkStatus: z.enum(["pending", "review", "linked"]),
      customer: z.object({ id: z.uuid(), name: z.string() }).nullable(),
      processingStatus: z.enum(["received", "contracted", "closed"]),
      decidedAt: timestamp.nullable(),
      version: z.number().int().min(1).max(2147483647),
    }),
  ),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().min(1).max(100),
  totalPages: z.number().int().nonnegative(),
});
const version = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const base = { id: z.uuid(), expectedVersion: version };
const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .optional();
export const metadataInputSchema = z
  .strictObject({
    ...base,
    guardianPhone: z
      .string()
      .transform((s) => s.replace(/[\s()-]/g, ""))
      .refine((s) => s === "" || /^\+?\d{7,15}$/.test(s))
      .transform((s) => s || null)
      .optional(),
    guardianRelation: nullableText(50),
    school: nullableText(200),
    acquisitionSource: nullableText(200),
  })
  .refine((value) =>
    metadataFields.some((field) => value[field] !== undefined),
  );
export const linkInputSchema = z.strictObject({
  ...base,
  customerId: z.uuid().transform((v) => v.toLowerCase()),
});
export const closeInputSchema = z.strictObject({
  ...base,
  reason: z.string().trim().min(1).max(2000),
});
export type ApplicationResult = AdminDataActionResult<StudentApplicationDetail>;
export type ApplicationAcceptance = {
  readonly result: ApplicationResult;
  readonly version: number;
} | null;
export function applicationChangeState(
  application: StudentApplicationDetail,
  initialVersion: number,
  result: ApplicationResult,
  acceptance: ApplicationAcceptance,
) {
  const response =
    result.kind === "success"
      ? result.data
      : result.kind === "error" && result.conflict?.target === "application"
        ? result.conflict.current
        : null;
  const snapshot = response?.id === application.id ? response : null;
  const current =
    snapshot && snapshot.version >= application.version
      ? snapshot
      : application;
  const conflicted =
    result.kind === "error" && result.conflict?.target === "application";
  const ownSuccess = result.kind === "success" && snapshot === current;
  const needsAcknowledgment = Boolean(
    (conflicted || (!ownSuccess && current.version !== initialVersion)) &&
    !(acceptance?.result === result && acceptance.version === current.version),
  );
  return {
    current,
    conflicted,
    needsAcknowledgment,
    canDecide: current.processingStatus === "received",
    canWrite: current.version < 2147483647,
  };
}
export function safePhotoHref(value: string | null): string | null {
  if (!value || /[\u0000-\u0020\u007f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
