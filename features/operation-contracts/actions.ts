"use server";
import { refreshRelatedViews } from "./cache";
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
import { todayInSeoul } from "./contract-period";
import { periodBody } from "./terms";
import { roomHref } from "@/features/operation/query-state";

function periodInput(data: FormData) {
  return {
    ...periodBody(data),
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
function confirmInputMessage(error: z.ZodError) {
  const fields = new Set(error.issues.map(({ path }) => path[0]));
  if (fields.has("durationMonths"))
    return "계약 개월 수를 1~60의 정수로 입력해 주세요.";
  if (fields.has("monthlyRentKrw"))
    return "계약 월세를 1원~1억 원의 정수로 입력해 주세요.";
  if (fields.has("signedOn")) return "계약 체결일을 입력해 주세요.";
  if (fields.has("houseStructure")) return "계약서 건물 구조를 선택해 주세요.";
  return "신청·방·버전과 계약 기간을 확인해 주세요.";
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
        "게스트·방·계약 기간과 등록 요청을 확인해 주세요. 개월 수는 1~60이며 예정 퇴실일은 입주일보다 빠를 수 없습니다.",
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
      signedOn: data.get("signedOn"),
      houseStructure: data.get("houseStructure"),
    });
    if (!parsed.success)
      return adminActionFailure(confirmInputMessage(parsed.error));
    if (parsed.data.plannedEndDate < todayInSeoul())
      return adminActionFailure("종료일이 지난 계약으로 확정할 수 없습니다.");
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
