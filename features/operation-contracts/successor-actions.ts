"use server";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminDataActionResult,
} from "@/lib/actions/result";
import { AdminApiError, adminApiFailureResult } from "@/lib/api/errors";
import {
  offlineContractDetailSchema,
  type OfflineContractDetail,
} from "@/lib/api/operation-schemas";
import { amountBody, amountFields, contractHref } from "./models";
import {
  successorInputSchema,
  successorHref,
  successorLabels,
} from "./successor-models";
import { refreshRelatedViews } from "./cache";
export async function registerSuccessor(
  previousContractId: string,
  mode: string,
  roomId: string,
  requestKey: string,
  _previous: AdminDataActionResult<OfflineContractDetail>,
  data: FormData,
): Promise<AdminDataActionResult<OfflineContractDetail>> {
  return runAdminMutationAction("OCT-02", async ({ read, mutateWithData }) => {
    let amounts;
    try {
      amounts = amountBody(
        Object.fromEntries(
          amountFields.flatMap((f) => [
            [`${f}Mode`, data.get(`${f}Mode`) ?? "default"],
            [f, data.get(f)],
          ]),
        ),
      );
    } catch {
      return adminActionFailure(
        "금액 모드와 0~10억 원 정수 금액을 확인해 주세요.",
      );
    }
    const parsed = successorInputSchema.safeParse({
      previousContractId,
      mode,
      operatingRoomId: roomId,
      requestKey,
      startDate: data.get("startDate"),
      plannedEndDate: data.get("plannedEndDate"),
      ...amounts,
    });
    if (!parsed.success)
      return adminActionFailure(
        "이전 계약·대상 방·요청 키와 실제 계약 기간을 확인해 주세요.",
      );
    const { mode: operation, requestKey: key, ...values } = parsed.data;
    try {
      const previous = await read({
        operationId: "OCT-01",
        pathParameters: { id: values.previousContractId },
        responseSchema: offlineContractDetailSchema.refine(
          (v) => v.id.toLowerCase() === values.previousContractId,
        ),
        returnTo: successorHref(values.previousContractId, operation),
      });
      if (!previous.guest || !previous.operatingRoom)
        return adminActionFailure(
          "이전 계약의 게스트·방 정보를 확인할 수 없습니다. 계약 상세를 확인해 주세요.",
        );
      if (
        (operation === "renew" &&
          previous.operatingRoom.id !== values.operatingRoomId) ||
        (operation === "move" &&
          previous.operatingRoom.id === values.operatingRoomId)
      )
        return adminActionFailure(
          operation === "renew"
            ? "재계약은 이전 계약과 같은 운영 방을 선택해야 합니다."
            : "방 이동은 이전 계약과 다른 운영 방을 선택해야 합니다.",
        );
      // API owns current predecessor/hold/period checks and idempotent replay.
      // Do not block a saved-key replay merely because predecessor status changed.
      const result = await mutateWithData({
        body: { ...values, guestId: previous.guest.id },
        idempotencyKey: key,
        responseSchema: offlineContractDetailSchema.refine(
          (v) =>
            v.previousContractId?.toLowerCase() === values.previousContractId &&
            v.guest?.id.toLowerCase() === previous.guest!.id.toLowerCase() &&
            v.operatingRoom?.id.toLowerCase() === values.operatingRoomId,
        ),
        revalidatePaths: [
          contractHref(values.previousContractId),
          successorHref(values.previousContractId, operation),
        ],
        revalidateOnConflict: true,
        successMessage: `${successorLabels[operation]} 후속 계약을 등록했습니다.`,
      });
      refreshRelatedViews();
      return result;
    } catch (error) {
      if (error instanceof AdminApiError) return adminApiFailureResult(error);
      throw error;
    }
  });
}
