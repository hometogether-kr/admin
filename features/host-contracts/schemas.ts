import { z } from "zod";
const int = z.number().int().nonnegative();
export const hostContractSchema = z.object({
  id: z.uuid(),
  status: z.enum(["in_progress", "completed", "closed"]),
  version: int.min(1),
  monthlyRentKrw: int,
  depositKrw: int,
  contractStartDate: z.string().nullable(),
  contractEndDate: z.string().nullable(),
  inputVersion: int,
  conditionsVersion: int.min(1),
  currentDocumentVersion: int.nullable(),
  completedAt: z.iso.datetime().nullable(),
  maskedPhone: z.string(),
  hostName: z.string().nullable(),
  address: z.string().nullable(),
  createdAt: z.iso.datetime(),
  pdfStatus: z.enum([
    "not_requested",
    "queued",
    "running",
    "retry",
    "succeeded",
    "needs_attention",
    "cancelled",
    "ready",
  ]),
});
export type HostContract = z.infer<typeof hostContractSchema>;
export const hostContractDetailSchema = hostContractSchema.extend({
  registeredPhone: z.string().regex(/^010\d{8}$/),
  specialTerms: z.string().nullable(),
  templateVersionId: z.uuid().nullable(),
  updatedAt: z.iso.datetime(),
});
export type HostContractDetail = z.infer<typeof hostContractDetailSchema>;
export const hostContractListSchema = z.object({
  items: z.array(hostContractSchema),
  total: int,
  page: int.min(1),
  limit: int.min(1),
  totalPages: int,
});
export const templatesSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      version: int.min(1),
      sourceReference: z.string(),
      sealVersion: z.string(),
    }),
  ),
});
export type ContractTemplate = z.infer<typeof templatesSchema>["items"][number];
export const commandResponseSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  version: int.min(1),
});
export const retryResponseSchema = z.object({
  id: z.uuid(),
  version: int.min(1),
  pdfStatus: z.string(),
});

export const noticeResponseSchema = z.object({
  jobId: z.uuid(),
  invitationId: z.uuid(),
  expiresAt: z.iso.datetime(),
});
export const deliveryStatusSchema = z.object({
  ready: z.boolean(),
  missingSettings: z.array(z.string()),
  latest: z
    .object({
      jobId: z.uuid(),
      purpose: z.enum(["start", "reissue", "pdf"]),
      state: z.enum([
        "queued",
        "sending",
        "accepted",
        "delivered",
        "failed",
        "unknown",
        "needs_attention",
        "cancelled",
      ]),
      jobStatus: z.enum([
        "queued",
        "running",
        "retry",
        "succeeded",
        "needs_attention",
        "cancelled",
      ]),
      attempts: z.number().int().nonnegative(),
      createdAt: z.iso.datetime(),
      expiresAt: z.iso.datetime(),
      errorCode: z.string().nullable(),
    })
    .nullable(),
});
export type DeliveryStatus = z.infer<typeof deliveryStatusSchema>;
