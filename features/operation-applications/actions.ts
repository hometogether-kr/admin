"use server";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import { adminActionFailure } from "@/lib/actions/result";
import { AdminApiError, adminApiFailureResult } from "@/lib/api/errors";
import { CUSTOMER_PATH, customerHref } from "@/features/operation/query-state";
import {
  APPLICATION_PATH,
  applicationHref,
  metadataFields,
  metadataInputSchema,
  linkInputSchema,
  closeInputSchema,
  type ApplicationResult,
} from "./models";
import { applicationResponseSchema } from "./queries";

export async function changeApplication(
  id: string,
  _previous: ApplicationResult,
  data: FormData,
): Promise<ApplicationResult> {
  const change = data.get("change");
  if (change !== "metadata" && change !== "link" && change !== "close")
    return adminActionFailure("변경할 작업을 선택해 주세요.");
  const operationId =
    change === "metadata" ? "OPA-03" : change === "link" ? "OPA-04" : "OPA-05";
  return runAdminMutationAction(
    operationId,
    async ({ mutateWithData, read }) => {
      const input = { id, expectedVersion: data.get("expectedVersion") };
      const parsed =
        change === "metadata"
          ? metadataInputSchema.safeParse({
              ...input,
              ...Object.fromEntries(
                metadataFields
                  .filter((field) => data.has(field))
                  .map((field) => [field, data.get(field)]),
              ),
            })
          : change === "link"
            ? linkInputSchema.safeParse({
                ...input,
                customerId: data.get("customerId"),
              })
            : closeInputSchema.safeParse({
                ...input,
                reason: data.get("reason"),
              });
      if (!parsed.success)
        return adminActionFailure(
          change === "metadata"
            ? "정정할 항목을 하나 이상 선택하고 입력값을 확인해 주세요. 공란은 해당 정보를 삭제합니다."
            : change === "link"
              ? "연결할 게스트 고객 ID와 버전을 확인해 주세요."
              : "이탈 사유를 1~2000자로 입력하고 버전을 확인해 주세요.",
        );
      const { id: applicationId, ...body } = parsed.data;
      try {
        const before = await read({
          operationId: "OPA-02",
          pathParameters: { id: applicationId },
          responseSchema: applicationResponseSchema(applicationId),
          returnTo: applicationHref(applicationId),
        });
        const paths = [
          APPLICATION_PATH,
          applicationHref(applicationId),
          CUSTOMER_PATH,
        ];
        if (before.customer) paths.push(customerHref(before.customer.id));
        if ("customerId" in body) paths.push(customerHref(body.customerId));
        return await mutateWithData({
          pathParameters: { id: applicationId },
          body,
          responseSchema: applicationResponseSchema(applicationId),
          revalidatePaths: [...new Set(paths)],
          revalidateOnConflict: true,
          successMessage:
            change === "metadata"
              ? "신청 메타정보를 정정했습니다."
              : change === "link"
                ? "게스트 고객을 연결했습니다."
                : "입주신청을 이탈 처리했습니다.",
        });
      } catch (error) {
        if (error instanceof AdminApiError) return adminApiFailureResult(error);
        throw error;
      }
    },
  );
}
