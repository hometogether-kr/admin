"use server";

import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminActionResult,
} from "@/lib/actions/result";
import { ROOM_INTAKE_LIST_PATH, roomIntakeDetailHref } from "./constants";
import {
  roomIntakeStatusInputSchema,
  roomIntakeStatusResponseSchema,
} from "./schema";

export async function updateRoomIntakeStatus(
  id: string,
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("RIN-03", ({ mutate }) => {
    const parsed = roomIntakeStatusInputSchema.safeParse({
      id,
      status: formData.get("status"),
      expectedVersion: formData.get("expectedVersion"),
    });
    if (!parsed.success) {
      return adminActionFailure(
        "변경할 상담 상태와 접수 정보를 확인해 주세요.",
      );
    }

    const { status, expectedVersion } = parsed.data;
    return mutate({
      pathParameters: { id: parsed.data.id },
      body: { status, expectedVersion },
      responseSchema: roomIntakeStatusResponseSchema,
      revalidatePaths: [
        ROOM_INTAKE_LIST_PATH,
        roomIntakeDetailHref(parsed.data.id),
      ],
      revalidateOnConflict: true,
      successMessage: "상담 상태를 변경했습니다.",
    });
  });
}
