"use server";

import { z } from "zod";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import { adminActionFailure, type AdminActionResult } from "@/lib/actions/result";
import { listPath, detailPath, memoInput } from "./schema";

export async function saveMemo(id: string, version: number, _: AdminActionResult, data: FormData) {
  return runAdminMutationAction("KRT-03", ({ mutate }) => {
    const input = memoInput.safeParse({ id, version, memo: data.get("memo") });
    if (!input.success) return adminActionFailure("메모를 2,000자 이내로 입력해 주세요.");
    return mutate({
      pathParameters: { id },
      body: { memo: input.data.memo, version },
      responseSchema: z.object({ version: z.int().positive() }),
      revalidatePaths: [detailPath(id)],
      successMessage: "메모를 저장했습니다.",
    });
  });
}

export async function complete(id: string) {
  return runAdminMutationAction("KRT-04", ({ mutate }) => {
    if (!z.uuid().safeParse(id).success) return adminActionFailure("신청 정보를 확인해 주세요.");
    return mutate({
      pathParameters: { id },
      responseSchema: z.object({ completed: z.literal(true) }),
      revalidatePaths: [listPath, detailPath(id)],
      successMessage: "상담을 완료했습니다. 발송 내역에서 처리 결과를 확인해 주세요.",
    });
  });
}
