import { z } from "zod";

export const settlementId = z.uuid();
export const SETTLEMENTS = "/settlements";
export const PAGE_SIZE = 20;

const krw = z.number().int().min(0);
const dateTime = z.iso.datetime({ offset: true });
const pageMeta = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
const transaction = z.object({
  id: settlementId,
  contractId: settlementId,
  sourceTransactionRef: z.string(),
  evidenceReference: z.string(),
  receivedKrw: krw,
  allocatedKrw: krw,
  unallocatedKrw: krw,
  actualAt: dateTime,
  verifiedAt: dateTime,
  state: z.enum(["UNMATCHED", "PARTIALLY_ALLOCATED", "ALLOCATED", "REVIEW_REQUIRED"]),
  reviewReason: z.enum(["CONTRACT_CANCELLED", "INITIAL_PAYMENT_CUTOFF"]).nullable(),
  version: z.number().int().positive(),
});
const round = z.object({
  roundId: settlementId,
  contractId: settlementId,
  roundNumber: z.number().int().positive(),
  dueDate: z.iso.date(),
  state: z.enum(["NOT_OPEN", "WAITING", "OVERDUE", "PAID", "EXPIRED", "CANCELLED"]),
  matchState: z.enum(["NONE", "PARTIAL", "MATCHED", "REVIEW_REQUIRED"]),
  pricingState: z.enum(["FINALIZED", "FEE_POLICY_PENDING", "RENT_BREAKDOWN_PENDING"]),
  matchedKrw: krw,
  remainingKrw: krw.nullable(),
  paidAt: dateTime.nullable(),
  version: z.number().int().positive(),
});
const audit = z.object({
  id: settlementId,
  roundId: settlementId,
  actorId: settlementId,
  action: z.enum(["ALLOCATE", "ALLOCATION_REVIEW", "PARTIAL_REVIEW"]),
  reason: z.string(),
  amountKrw: krw.nullable(),
  beforeUnallocatedKrw: krw.nullable(),
  afterUnallocatedKrw: krw.nullable(),
  createdAt: dateTime,
});
export const transactionsResponse = z.object({ items: z.array(transaction), meta: pageMeta });
export const roundsResponse = z.object({ items: z.array(round), meta: pageMeta });
export const transactionDetailResponse = z.object({
  transaction,
  audit: z.array(audit),
  auditMeta: pageMeta,
});
export function allocationResponse(transactionId: string, roundId: string) {
  return z.object({ transaction, round, audit, amountKrw: krw })
    .refine((result) => result.transaction.id === transactionId &&
      result.round.roundId === roundId &&
      result.round.contractId === result.transaction.contractId);
}
export type SettlementTransaction = z.infer<typeof transaction>;
export type SettlementRound = z.infer<typeof round>;
export type SettlementAudit = z.infer<typeof audit>;

const positiveIntegerInput = z.preprocess((value) =>
  typeof value === "string" && /^[1-9][0-9]*$/u.test(value) ? Number(value) : value,
  z.number().int().positive(),
);
export const allocationInputSchema = z.object({
  roundId: settlementId,
  expectedRoundVersion: positiveIntegerInput,
  expectedTransactionVersion: positiveIntegerInput,
  amountKrw: positiveIntegerInput,
  reason: z.string().trim().refine((value) =>
    value.length > 0 && Array.from(value).length <= 500 && !value.includes(String.fromCharCode(0))),
});

export function pageNumber(value: unknown): number {
  const parsed = positiveIntegerInput.safeParse(value);
  return parsed.success && parsed.data <= 2147483647 ? parsed.data : 1;
}

export function settlementDetailHref(
  id: string,
  { roundPage = 1, auditPage = 1 }: { roundPage?: number; auditPage?: number } = {},
): string {
  const query = new URLSearchParams();
  if (roundPage > 1) query.set("roundPage", String(roundPage));
  if (auditPage > 1) query.set("auditPage", String(auditPage));
  return query.size ? `${SETTLEMENTS}/${id}?${query}` : `${SETTLEMENTS}/${id}`;
}

export function allocationLimit(
  transaction: Pick<SettlementTransaction, "contractId" | "reviewReason" | "unallocatedKrw">,
  round: Pick<SettlementRound, "contractId" | "state" | "matchState" | "pricingState" | "remainingKrw">,
): number {
  if (
    transaction.contractId !== round.contractId ||
    transaction.reviewReason === "CONTRACT_CANCELLED" ||
    (round.state !== "WAITING" && round.state !== "OVERDUE") ||
    round.matchState === "REVIEW_REQUIRED" ||
    round.pricingState !== "FINALIZED"
  ) return 0;
  return Math.min(transaction.unallocatedKrw, round.remainingKrw ?? 0);
}

export type AllocationResult = z.infer<ReturnType<typeof allocationResponse>>;
export type SettlementPageMeta = z.infer<typeof pageMeta>;

export const transactionLabels: Record<SettlementTransaction["state"], string> = {
  UNMATCHED: "미배분",
  PARTIALLY_ALLOCATED: "일부 배분",
  ALLOCATED: "배분 완료",
  REVIEW_REQUIRED: "운영 검토 필요",
};

export function roundStatus(round: SettlementRound) {
  if (round.state === "PAID") return "완납";
  if (round.state === "CANCELLED") return "취소";
  if (round.state === "EXPIRED") return "마감";
  if (round.matchState === "REVIEW_REQUIRED") return "운영 검토 필요";
  if (round.pricingState !== "FINALIZED") return "납부액 미확정";
  if (round.matchState === "PARTIAL") return round.state === "OVERDUE" ? "기한 경과 · 일부 납부" : "일부 납부";
  if (round.state === "OVERDUE") return "기한 경과";
  return round.state === "NOT_OPEN" ? "청구 예정" : "납부 대기";
}
