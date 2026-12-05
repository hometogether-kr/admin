"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminDataActionResult,
} from "@/lib/actions/result";
import {
  offlineContractDetailSchema,
  type OfflineContractDetail,
} from "@/lib/api/operation-schemas";
import { applicationResponseSchema } from "@/features/operation-applications/queries";
import {
  applicationHref,
  type ApplicationResult,
} from "@/features/operation-applications/models";
import {
  amountBody,
  amountFields,
  createInputSchema,
  confirmInputSchema,
  CONTRACT_NEW,
  confirmationHref,
} from "./models";
import { roomHref } from "@/features/operation/query-state";

// These constant patterns cover host/customer histories and online requests
// that the API may automatically cancel when accepting an offline period.
function refreshRelatedViews() {
  revalidatePath("/operation", "layout");
  for (const path of [
    "/reservations",
    "/reservations/[id]",
    "/contracts",
    "/contracts/[id]",
    "/rooms",
    "/rooms/[id]",
  ])
    revalidatePath(path, "page");
}
function periodInput(data: FormData) {
  return {
    startDate: data.get("startDate"),
    plannedEndDate: data.get("plannedEndDate"),
    ...amountBody(
      Object.fromEntries(
        amountFields.flatMap((f) => [
          [`${f}Mode`, data.get(`${f}Mode`) ?? "default"],
          [f, data.get(f)],
        ]),
      ),
    ),
  };
}
export async function registerContract(
  guestId: string,
  roomId: string,
  requestKey: string,
  _previous: AdminDataActionResult<OfflineContractDetail>,
  data: FormData,
): Promise<AdminDataActionResult<OfflineContractDetail>> {
  return runAdminMutationAction("OCT-02", async ({ mutateWithData }) => {
    let input;
    try {
      input = periodInput(data);
    } catch {
      return adminActionFailure(
        "금액 모드와 0~10억 원의 정수 금액을 확인해 주세요.",
      );
    }
    const parsed = createInputSchema.safeParse({
      ...input,
      guestId,
      operatingRoomId: roomId,
    });
    if (!parsed.success || !z.uuid().safeParse(requestKey).success)
      return adminActionFailure(
        "게스트·방·계약 기간과 등록 요청을 확인해 주세요. 예정 퇴실일은 입주일보다 빠를 수 없습니다.",
      );
    const result = await mutateWithData({
      body: parsed.data,
      idempotencyKey: requestKey,
      responseSchema: offlineContractDetailSchema,
      revalidatePaths: [CONTRACT_NEW, roomHref(parsed.data.operatingRoomId)],
      revalidateOnConflict: true,
      successMessage: "오프라인 계약을 등록했습니다.",
    });
    refreshRelatedViews();
    return result;
  });
}
export async function confirmApplication(
  id: string,
  roomId: string,
  _previous: ApplicationResult,
  data: FormData,
): Promise<ApplicationResult> {
  return runAdminMutationAction("OPA-06", async ({ mutateWithData }) => {
    let input;
    try {
      input = periodInput(data);
    } catch {
      return adminActionFailure(
        "금액 모드와 0~10억 원의 정수 금액을 확인해 주세요.",
      );
    }
    const parsed = confirmInputSchema.safeParse({
      ...input,
      id,
      operatingRoomId: roomId,
      expectedVersion: data.get("expectedVersion"),
    });
    if (!parsed.success)
      return adminActionFailure(
        "신청·방·버전과 계약 기간을 확인해 주세요. 예정 퇴실일은 입주일보다 빠를 수 없습니다.",
      );
    const { id: applicationId, ...body } = parsed.data;
    const result = await mutateWithData({
      pathParameters: { id: applicationId },
      body,
      responseSchema: applicationResponseSchema(applicationId),
      revalidatePaths: [
        applicationHref(applicationId),
        confirmationHref(applicationId),
        roomHref(body.operatingRoomId),
      ],
      revalidateOnConflict: true,
      successMessage: "입주신청을 계약으로 확정했습니다.",
    });
    refreshRelatedViews();
    return result;
  });
}
