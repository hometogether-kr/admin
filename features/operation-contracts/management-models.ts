import { z } from "zod";
import type { AdminDataActionResult } from "@/lib/actions/result";
import type { OfflineContractDetail } from "@/lib/api/operation-schemas";
import { amountFields, type AmountField } from "./models";
export const managementLabels = {
  update: "기간·금액 수정",
  cancel: "입주 전 취소",
  end: "정상 종료",
  earlyExit: "중도 퇴실",
  release: "검토 보류 해제",
} as const;
export type ManagementChange = keyof typeof managementLabels;
export const managementChangeSchema = z.enum([
  "update",
  "cancel",
  "end",
  "earlyExit",
  "release",
]);
export const managementOperations = {
  update: "OCT-03",
  cancel: "OCT-04",
  end: "OCT-05",
  earlyExit: "OCT-06",
  release: "OCT-07",
} as const;
export const kstToday = (now = new Date()) =>
  new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
const version = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const amount = z.number().int().min(0).max(1000000000).nullable().optional();
const base = {
  id: z.uuid().transform((v) => v.toLowerCase()),
  expectedVersion: version,
};
const reason = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v || null)
  .optional();
export function managementInputSchema(today: string) {
  const exitDate = z.iso.date().refine((v) => v <= today);
  return z.discriminatedUnion("change", [
    z
      .strictObject({
        ...base,
        change: z.literal("update"),
        startDate: z.iso.date().optional(),
        plannedEndDate: z.iso.date().optional(),
        monthlyRentKrw: amount,
        managementFeeKrw: amount,
        exitFeeKrw: amount,
        depositKrw: amount,
      })
      .refine(
        (v) =>
          v.startDate === undefined ||
          v.plannedEndDate === undefined ||
          v.startDate <= v.plannedEndDate,
      )
      .refine((v) =>
        ["startDate", "plannedEndDate", ...amountFields].some(
          (k) => v[k as keyof typeof v] !== undefined,
        ),
      ),
    z.strictObject({ ...base, change: z.literal("cancel"), reason }),
    z.strictObject({
      ...base,
      change: z.literal("end"),
      reason,
      actualEndDate: exitDate.optional(),
    }),
    z.strictObject({
      ...base,
      change: z.literal("earlyExit"),
      reason: z.string().trim().min(1).max(500),
      actualEndDate: exitDate,
    }),
    z.strictObject({ ...base, change: z.literal("release") }),
  ]);
}
export function managementAmountBody(
  input: Readonly<Record<string, unknown>>,
): Partial<Record<AmountField, number | null>> {
  const out: Partial<Record<AmountField, number | null>> = {};
  for (const field of amountFields) {
    const mode = z
      .enum(["keep", "custom", "none"])
      .parse(input[`${field}Mode`] ?? "keep");
    if (mode === "none") out[field] = null;
    else if (mode === "custom")
      out[field] = z
        .string()
        .trim()
        .regex(/^\d+$/)
        .transform(Number)
        .pipe(z.number().int().max(1000000000))
        .parse(input[field]);
  }
  return out;
}
export type ManagementResult = AdminDataActionResult<OfflineContractDetail>;
export type ManagementAcceptance = {
  readonly result: ManagementResult;
  readonly version: number;
} | null;
export function managementState(
  contract: OfflineContractDetail,
  initialVersion: number,
  result: ManagementResult,
  acceptance: ManagementAcceptance,
  today: string,
  observed?: OfflineContractDetail,
) {
  const response =
    result.kind === "success"
      ? result.data
      : result.kind === "error" && result.conflict?.target === "contract"
        ? result.conflict.current
        : null;
  const snapshot = response?.id === contract.id ? response : null;
  const candidate =
    snapshot && snapshot.version >= contract.version ? snapshot : contract;
  const current =
    observed?.id === contract.id && observed.version > candidate.version
      ? observed
      : candidate;
  const conflict =
    result.kind === "error" && result.conflict?.target === "contract";
  const success = result.kind === "success" && snapshot === current;
  const needsAcknowledgment = Boolean(
    (conflict || (!success && current.version !== initialVersion)) &&
    !(acceptance?.result === result && acceptance.version === current.version),
  );
  const writable = current.version < 2147483647;
  const live = current.state === "confirmed" && writable;
  const exit = live && !current.periodReviewHold;
  return {
    current,
    needsAcknowledgment,
    allowed: {
      update: live,
      cancel: live && (current.periodReviewHold || current.startDate > today),
      end: exit && current.plannedEndDate <= today,
      earlyExit: exit && current.startDate <= today,
      release:
        writable && current.periodReviewHold && current.state !== "cancelled",
    },
  };
}
