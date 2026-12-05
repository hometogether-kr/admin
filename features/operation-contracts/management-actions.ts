"use server";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import { adminActionFailure } from "@/lib/actions/result";
import { offlineContractDetailSchema } from "@/lib/api/operation-schemas";
import { amountFields, contractHref } from "./models";
import {
  managementChangeSchema,
  managementInputSchema,
  managementOperations,
  managementAmountBody,
  managementLabels,
  kstToday,
  type ManagementResult,
} from "./management-models";
import { refreshRelatedViews } from "./cache";
export async function changeContract(
  id: string,
  _previous: ManagementResult,
  data: FormData,
): Promise<ManagementResult> {
  const change = managementChangeSchema.safeParse(data.get("change"));
  if (!change.success)
    return adminActionFailure("변경할 계약 작업을 선택해 주세요.");
  return runAdminMutationAction(
    managementOperations[change.data],
    async ({ mutateWithData }) => {
      const base = {
        id,
        change: change.data,
        expectedVersion: data.get("expectedVersion"),
      };
      let input;
      try {
        if (change.data === "update")
          input = {
            ...base,
            ...Object.fromEntries(
              ["startDate", "plannedEndDate"]
                .filter((f) => data.has(f))
                .map((f) => [f, data.get(f)]),
            ),
            ...managementAmountBody(
              Object.fromEntries(
                amountFields.flatMap((f) => [
                  [`${f}Mode`, data.get(`${f}Mode`) ?? "keep"],
                  [f, data.get(f)],
                ]),
              ),
            ),
          };
        else if (change.data === "release") input = base;
        else
          input = {
            ...base,
            ...(data.has("reason") ? { reason: data.get("reason") } : {}),
            ...((change.data === "end" || change.data === "earlyExit") &&
            data.has("actualEndDate")
              ? { actualEndDate: data.get("actualEndDate") }
              : {}),
          };
      } catch {
        return adminActionFailure(
          "금액은 기존값 유지·직접 입력·미입력 중 선택하고 직접 입력은 0~10억 원의 정수로 지정해 주세요.",
        );
      }
      const parsed = managementInputSchema(kstToday()).safeParse(input);
      if (!parsed.success)
        return adminActionFailure(
          change.data === "update"
            ? "수정할 날짜나 금액을 하나 이상 선택하고 실제 날짜·기간 순서·금액·버전을 확인해 주세요."
            : "실제 퇴실일은 오늘(한국 시간) 이하이며, 중도 퇴실은 날짜와 1~500자 사유가 필요합니다. 사유·버전·대상을 확인해 주세요.",
        );
      const { id: contractId, change: operation, ...body } = parsed.data;
      const result = await mutateWithData({
        pathParameters: { id: contractId },
        body,
        responseSchema: offlineContractDetailSchema.refine(
          (c) => c.id.toLowerCase() === contractId,
        ),
        revalidatePaths: [contractHref(contractId)],
        revalidateOnConflict: true,
        successMessage: `${managementLabels[operation]} 처리를 완료했습니다.`,
      });
      refreshRelatedViews();
      return result;
    },
  );
}
