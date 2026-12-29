"use server";

import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminActionResult,
} from "@/lib/actions/result";
import {
  memberCorrectionSchema,
  memberGenderDeletionSchema,
  memberLinkApprovalSchema,
  memberUnlinkSchema,
} from "./kakao-sync-contracts";

export async function correctMemberAction(
  _previous: AdminActionResult,
  form: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("USR-12", ({ mutate }) => {
    const parsed = memberCorrectionSchema.safeParse({
      userId: form.get("userId"),
      reason: form.get("reason"),
      verificationId: form.get("verificationId"),
      name: form.get("name"),
      email: form.get("email"),
      phone: form.get("phone"),
    });
    if (!parsed.success) {
      return adminActionFailure(
        "정정할 정보와 사유, 본인 확인 기록 ID를 확인해 주세요.",
      );
    }
    const { userId, reason, verificationId, name, email, phone } = parsed.data;
    return mutate({
      pathParameters: { id: userId },
      body: {
        reason,
        verificationId,
        ...(name === undefined ? {} : { name }),
        ...(email === undefined ? {} : { email }),
        ...(phone === undefined ? {} : { phone }),
      },
      responseSchema: null,
      revalidatePaths: ["/users", `/users/${userId}`],
      successMessage: "회원 정보를 정정했습니다.",
    });
  });
}

export async function deleteMemberGenderAction(
  _previous: AdminActionResult,
  form: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("USR-13", ({ mutate }) => {
    const parsed = memberGenderDeletionSchema.safeParse({
      userId: form.get("userId"),
      requestId: form.get("requestId"),
    });
    if (!parsed.success)
      return adminActionFailure("회원의 삭제 요청 기록 ID를 확인해 주세요.");
    const { userId, requestId } = parsed.data;
    return mutate({
      pathParameters: { id: userId },
      body: { action: "DELETE_GENDER", reason: "MEMBER_REQUEST", requestId },
      responseSchema: null,
      revalidatePaths: [`/users/${userId}`],
      successMessage: "회원 요청에 따라 성별 정보를 삭제했습니다.",
    });
  });
}

export async function approveMemberLinkAction(
  _previous: AdminActionResult,
  form: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("USR-16", ({ mutate }) => {
    const parsed = memberLinkApprovalSchema.safeParse({
      linkRequestId: form.get("linkRequestId"),
      customerId: form.get("customerId"),
      verificationId: form.get("verificationId"),
      consentRecordId: form.get("consentRecordId"),
      verificationMethod: form.get("verificationMethod"),
    });
    if (!parsed.success)
      return adminActionFailure(
        "운영 고객, 본인 확인 수단과 동의 기록을 확인해 주세요.",
      );
    const { linkRequestId, ...body } = parsed.data;
    return mutate({
      pathParameters: { id: linkRequestId },
      body,
      responseSchema: null,
      revalidatePaths: ["/users/link-requests"],
      revalidateOnConflict: true,
      successMessage: "운영 고객 연결을 승인했습니다.",
    });
  });
}

export async function unlinkMemberCustomerAction(
  _previous: AdminActionResult,
  form: FormData,
): Promise<AdminActionResult> {
  return runAdminMutationAction("USR-17", ({ mutate }) => {
    const parsed = memberUnlinkSchema.safeParse({
      linkId: form.get("linkId"),
      userId: form.get("userId"),
      reason: form.get("reason"),
    });
    if (!parsed.success)
      return adminActionFailure("연결 해제 사유를 확인해 주세요.");
    const { linkId, userId, reason } = parsed.data;
    return mutate({
      pathParameters: { id: linkId },
      body: { reason },
      responseSchema: null,
      revalidatePaths: ["/users/link-requests", `/users/${userId}`],
      successMessage: "운영 고객 연결을 해제했습니다.",
    });
  });
}
