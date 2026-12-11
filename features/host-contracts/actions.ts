"use server";
import { z } from "zod";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminActionResult,
  type AdminDataActionResult,
} from "@/lib/actions/result";
import {
  commandInputSchema,
  conditionsInputSchema,
  createInputSchema,
} from "./models";
import {
  commandResponseSchema,
  retryResponseSchema,
  noticeResponseSchema,
} from "./schemas";
export async function createHostContract(
  requestKey: string,
  _previous: AdminDataActionResult<{ id: string }>,
  data: FormData,
): Promise<AdminDataActionResult<{ id: string }>> {
  return runAdminMutationAction("HCT-04", async ({ mutateWithData }) => {
    const input = createInputSchema.safeParse(Object.fromEntries(data));
    if (!input.success || !z.uuid().safeParse(requestKey).success)
      return adminActionFailure(
        "휴대폰 번호, 원 단위 금액, 특약(10,000자 이하)을 확인해 주세요.",
      );
    return mutateWithData({
      body: input.data,
      idempotencyKey: requestKey,
      responseSchema: commandResponseSchema,
      revalidatePaths: ["/host-contracts"],
      successMessage:
        "계약 초안을 만들었습니다. 템플릿과 조건을 확인해 주세요.",
    });
  });
}
export async function updateHostContract(
  _previous: AdminActionResult,
  data: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("HCT-05", async ({ mutate }) => {
    const command = commandInputSchema.safeParse(Object.fromEntries(data));
    const input = conditionsInputSchema.safeParse(Object.fromEntries(data));
    if (!command.success || !input.success)
      return adminActionFailure("템플릿, 원 단위 금액과 특약을 확인해 주세요.");
    const { id, expectedVersion, requestKey } = command.data;
    return mutate({
      pathParameters: { id },
      body: {
        ...input.data,
        specialTerms: input.data.specialTerms || null,
        expectedVersion,
      },
      idempotencyKey: requestKey,
      responseSchema: commandResponseSchema,
      revalidatePaths: ["/host-contracts", `/host-contracts/${id}`],
      revalidateOnConflict: true,
      successMessage: "계약 조건을 저장했습니다. 최신 조건을 확인해 주세요.",
    });
  });
}
export async function closeHostContract(
  _previous: AdminActionResult,
  data: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("HCT-06", async ({ mutate }) => {
    const command = commandInputSchema.safeParse(Object.fromEntries(data));
    if (!command.success)
      return adminActionFailure(
        "계약 정보를 새로고침한 뒤 다시 시도해 주세요.",
      );
    const { id, expectedVersion, requestKey } = command.data;
    return mutate({
      pathParameters: { id },
      body: { expectedVersion },
      idempotencyKey: requestKey,
      responseSchema: commandResponseSchema,
      revalidatePaths: ["/host-contracts", `/host-contracts/${id}`],
      revalidateOnConflict: true,
      successMessage:
        "계약 진행을 종료했습니다. 기존 접근 링크는 더 이상 사용할 수 없습니다.",
    });
  });
}
export async function retryHostContractPdf(
  _previous: AdminActionResult,
  data: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("HCT-08", async ({ mutate }) => {
    const command = commandInputSchema.safeParse(Object.fromEntries(data));
    if (!command.success)
      return adminActionFailure(
        "계약 정보를 새로고침한 뒤 다시 시도해 주세요.",
      );
    const { id, expectedVersion, requestKey } = command.data;
    return mutate({
      pathParameters: { id },
      body: { expectedVersion },
      idempotencyKey: requestKey,
      responseSchema: retryResponseSchema,
      revalidatePaths: ["/host-contracts", `/host-contracts/${id}`],
      revalidateOnConflict: true,
      successMessage:
        "PDF 재처리를 요청했습니다. 새로고침하여 상태를 확인해 주세요.",
    });
  });
}

export async function queueHostContractNotice(
  _previous: AdminActionResult,
  data: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("HCT-10", async ({ mutate }) => {
    const parsed = commandInputSchema.safeParse(Object.fromEntries(data));
    if (!parsed.success)
      return adminActionFailure(
        "계약 정보를 새로고침한 뒤 다시 시도해 주세요.",
      );
    const { id, expectedVersion, requestKey } = parsed.data;
    return mutate({
      pathParameters: { id },
      body: { expectedVersion },
      idempotencyKey: requestKey,
      responseSchema: noticeResponseSchema,
      revalidatePaths: ["/host-contracts", `/host-contracts/${id}`],
      revalidateOnConflict: true,
      successMessage:
        "알림톡 발송 대기에 등록했습니다. 실제 전달 결과는 발송 상태에서 확인해 주세요.",
    });
  });
}
