import { z } from "zod";
import { queryHref, type SearchParams } from "@/features/operation/query-state";
import {
  applicationChangeState,
  type ApplicationResult,
  type ApplicationAcceptance,
} from "@/features/operation-applications/models";
import {
  houseStructureSchema,
  type StudentApplicationDetail,
} from "@/lib/api/operation-schemas";
import {
  CONFIRM_RENT_MAX_KRW,
  CONTRACT_MONTHS_MAX,
  plannedEndDateFor,
} from "./contract-period";
export const CONTRACT_PATH = "/operation/contracts";
export const CONTRACT_NEW = `${CONTRACT_PATH}/new`;
export const contractHref = (id: string) =>
  `${CONTRACT_PATH}/${id.toLowerCase()}`;
export type Selection = {
  guestId?: string;
  roomId?: string;
  page?: number;
  limit?: number;
  name?: string;
};
export const contractNewHref = (q: Selection = {}) =>
  queryHref(CONTRACT_NEW, q);
export const confirmationHref = (
  id: string,
  q: Omit<Selection, "guestId"> = {},
) => queryHref(`/operation/applications/${id.toLowerCase()}/confirm`, q);
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(100000));
const selectionSchema = z.object({
  guestId: z
    .uuid()
    .transform((v) => v.toLowerCase())
    .optional()
    .catch(undefined),
  roomId: z
    .uuid()
    .transform((v) => v.toLowerCase())
    .optional()
    .catch(undefined),
  name: z.string().trim().min(1).max(100).optional().catch(undefined),
  page: positive.catch(1),
  limit: positive.pipe(z.number().max(100)).catch(20),
});
export const parseSelection = (raw: SearchParams) => selectionSchema.parse(raw);
export const amountFields = [
  "monthlyRentKrw",
  "managementFeeKrw",
  "exitFeeKrw",
  "depositKrw",
] as const;
export type AmountField = (typeof amountFields)[number];
export const amountLabels: Record<AmountField, string> = {
  monthlyRentKrw: "월세",
  managementFeeKrw: "관리비",
  exitFeeKrw: "퇴실비",
  depositKrw: "보증금",
};
export type AmountMode = "default" | "custom" | "none";
const amount = z.number().int().min(0).max(1000000000).nullable().optional();
const amounts = {
  monthlyRentKrw: amount,
  managementFeeKrw: amount,
  exitFeeKrw: amount,
  depositKrw: amount,
};
const period = {
  operatingRoomId: z.uuid().transform((v) => v.toLowerCase()),
  startDate: z.iso.date(),
  plannedEndDate: z.iso.date(),
  ...amounts,
};
export const durationMonthsSchema = z
  .number()
  .int()
  .min(1)
  .max(CONTRACT_MONTHS_MAX);
export const validPeriod = (v: {
  startDate: string;
  plannedEndDate: string;
  durationMonths?: number;
}) =>
  v.durationMonths === undefined
    ? v.startDate <= v.plannedEndDate
    : plannedEndDateFor(v.startDate, v.durationMonths) === v.plannedEndDate;
export const createInputSchema = z
  .strictObject({
    ...period,
    guestId: z.uuid().transform((v) => v.toLowerCase()),
    durationMonths: durationMonthsSchema.optional(),
  })
  .refine(validPeriod);
const version = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
export const confirmInputSchema = z
  .strictObject({
    ...period,
    id: z.uuid().transform((v) => v.toLowerCase()),
    expectedVersion: version,
    durationMonths: durationMonthsSchema,
    monthlyRentKrw: z.number().int().min(1).max(CONFIRM_RENT_MAX_KRW),
    signedOn: z.iso.date(),
    houseStructure: houseStructureSchema,
  })
  .refine(validPeriod);
export function amountBody(
  input: Readonly<Record<string, unknown>>,
): Partial<Record<AmountField, number | null>> {
  const result: Partial<Record<AmountField, number | null>> = {};
  for (const key of amountFields) {
    const mode = z
      .enum(["default", "custom", "none"])
      .parse(input[`${key}Mode`] ?? "default");
    if (mode === "none") result[key] = null;
    else if (mode === "custom")
      result[key] = z
        .string()
        .trim()
        .regex(/^\d+$/)
        .transform(Number)
        .pipe(z.number().int().max(1000000000))
        .parse(input[key]);
  }
  return result;
}
export function confirmationState(
  application: StudentApplicationDetail,
  initialVersion: number,
  result: ApplicationResult,
  acceptance: ApplicationAcceptance,
) {
  const state = applicationChangeState(
    application,
    initialVersion,
    result,
    acceptance,
  );
  return {
    ...state,
    canConfirm:
      state.canWrite &&
      state.canDecide &&
      state.current.linkStatus === "linked" &&
      state.current.customer?.type === "guest",
  };
}
