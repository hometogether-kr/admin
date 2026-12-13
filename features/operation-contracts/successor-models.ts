import { z } from "zod";
import type {
  OfflineContractDetail,
  OperatingRoom,
} from "@/lib/api/operation-schemas";
import { queryHref } from "@/features/operation/query-state";
import {
  createInputSchema,
  durationMonthsSchema,
  validPeriod,
  type Selection,
} from "./models";
export const successorModeSchema = z.enum(["renew", "move"]);
export type SuccessorMode = z.output<typeof successorModeSchema>;
export const successorLabels = { renew: "재계약", move: "방 이동" } as const;
export const successorHref = (
  id: string,
  mode: SuccessorMode,
  query: Pick<Selection, "roomId" | "name" | "page" | "limit"> = {},
) =>
  queryHref(
    `/operation/contracts/${id.toLowerCase()}/${mode}`,
    mode === "renew" ? {} : query,
  );
export const successorInputSchema = z
  .strictObject({
    mode: successorModeSchema,
    previousContractId: z.uuid().transform((v) => v.toLowerCase()),
    operatingRoomId: z.uuid().transform((v) => v.toLowerCase()),
    requestKey: z.uuid().transform((v) => v.toLowerCase()),
    startDate: z.iso.date(),
    plannedEndDate: z.iso.date(),
    durationMonths: durationMonthsSchema.optional(),
    monthlyRentKrw: createInputSchema.shape.monthlyRentKrw,
    managementFeeKrw: createInputSchema.shape.managementFeeKrw,
    exitFeeKrw: createInputSchema.shape.exitFeeKrw,
    depositKrw: createInputSchema.shape.depositKrw,
  })
  .refine(validPeriod);
export function predecessorBoundary(
  previous: OfflineContractDetail,
): string | null {
  return previous.state === "early_terminated"
    ? previous.actualEndDate
    : previous.plannedEndDate;
}
export function nextContractDate(value: string | null): string | null {
  if (!z.iso.date().safeParse(value).success) return null;
  const next = new Date(Date.parse(value! + "T00:00:00Z") + 86400000);
  return next.getUTCFullYear() > 9999 ? null : next.toISOString().slice(0, 10);
}
export function successorEligibility(
  previous: OfflineContractDetail,
  mode: SuccessorMode,
  target?: OperatingRoom,
) {
  const minStart = nextContractDate(predecessorBoundary(previous));
  let reason: string | null = null;
  if (previous.state === "cancelled")
    reason = "취소된 계약에서는 후속 계약을 등록할 수 없습니다.";
  else if (previous.periodReviewHold)
    reason = "이전 계약의 검토 보류를 먼저 정리해 주세요.";
  else if (!previous.guest || !previous.operatingRoom)
    reason = "이전 계약의 게스트·방 관계를 확인해 주세요.";
  else if (!minStart)
    reason =
      "이전 계약의 확정된 확보 종료일과 다음 입주 가능일을 확인해 주세요.";
  else if (target) {
    if (
      mode === "renew" &&
      (target.id !== previous.operatingRoom.id ||
        target.host.id !== previous.host?.id)
    )
      reason = "재계약은 이전 계약과 같은 방·호스트여야 합니다.";
    else if (mode === "move" && target.id === previous.operatingRoom.id)
      reason = "방 이동은 이전 계약과 다른 운영 방을 선택해 주세요.";
    else if (target.scheduleHold.active)
      reason = "선택한 방의 계약 일정 보류를 먼저 확인해 주세요.";
  }
  return { allowed: reason === null, reason, minStart };
}
