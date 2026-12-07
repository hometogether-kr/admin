"use server";

import { runAdminMutationAction } from "@/lib/actions/mutation";
import { adminActionFailure, type AdminDataActionResult } from "@/lib/actions/result";
import {
  allocationInputSchema,
  allocationResponse,
  SETTLEMENTS,
  settlementDetailHref,
  settlementId,
  type AllocationResult,
} from "./models";

export async function allocateSettlementDeposit(
  transactionId: string,
  expectedTransactionVersion: number,
  requestKey: string,
  rounds: readonly { id: string; version: number; limit: number }[],
  _previous: AdminDataActionResult<AllocationResult>,
  form: FormData,
): Promise<AdminDataActionResult<AllocationResult>> {
  return runAdminMutationAction("SET-04", async ({ mutateWithData }) => {
    const roundId = form.get("roundId");
    const round = rounds.find(({ id }) => id === roundId);
    const parsed = allocationInputSchema.safeParse({
      roundId,
      expectedRoundVersion: round?.version,
      expectedTransactionVersion,
      amountKrw: form.get("amountKrw"),
      reason: form.get("reason"),
    });

    if (!settlementId.safeParse(transactionId).success || !settlementId.safeParse(requestKey).success ||
        !round || !parsed.success || parsed.data.amountKrw > round.limit) {
      return adminActionFailure("선택한 회차, 배분 가능 금액과 처리 사유를 확인해 주세요.");
    }

    return mutateWithData({
      pathParameters: { transactionId },
      body: parsed.data,
      idempotencyKey: requestKey,
      responseSchema: allocationResponse(transactionId, round.id),
      revalidatePaths: [SETTLEMENTS, settlementDetailHref(transactionId)],
      revalidateOnConflict: true,
      successMessage: "입금을 계약 회차에 반영했습니다.",
    });
  });
}
