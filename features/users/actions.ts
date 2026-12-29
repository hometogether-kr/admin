"use server";

import {
  adminActionFailure,
  type AdminActionResult,
} from "@/lib/actions/result";
import {
  runAdminMutationAction,
  type AdminMutationActionContext,
} from "@/lib/actions/mutation";
import type { AdminJsonBody } from "@/lib/api/client";
import { AdminApiError, adminApiFailureResult } from "@/lib/api/errors";
import {
  adminUserDetailSchema,
  adminUserListSchema,
  sanctionFormSchema,
  sanctionSchema,
  studentProfileSchema,
  studentRejectionFormSchema,
  userMutationFormSchema,
  userUpdateFormSchema,
  type UserId,
} from "@/features/users/contracts";

async function validateStudentTarget(
  userId: UserId,
  read: AdminMutationActionContext["read"],
): Promise<AdminActionResult | null> {
  let role;
  try {
    const user = await read({
      operationId: "USR-02",
      pathParameters: { id: userId },
      responseSchema: adminUserDetailSchema,
      returnTo: `/users/${userId}`,
    });
    role = user.role;
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 409 &&
        cause.code === "MEMBER_MANAGEMENT_VERSION_REQUIRED") {
      const users = await read({
        operationId: "USR-01",
        responseSchema: adminUserListSchema,
        returnTo: "/users",
      });
      const user = users.find((member) => member.id === userId);
      if (!user) return adminActionFailure("대상을 찾을 수 없습니다.");
      role = user.role;
    } else if (cause instanceof AdminApiError) {
      return cause.status === 404
        ? adminActionFailure("대상을 찾을 수 없습니다.")
        : adminApiFailureResult(cause);
    } else {
      throw cause;
    }
  }

  if (role !== "student") {
    return adminActionFailure("학생 사용자에게만 인증 작업을 수행할 수 있습니다.");
  }
  return null;
}

export async function deleteUserAction(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  const operationId = "USR-09" as const;
  return runAdminMutationAction(operationId, ({ mutate }) => {
    const parsed = userMutationFormSchema.safeParse({
      userId: formData.get("userId"),
    });
    if (!parsed.success) return adminActionFailure("사용자 ID를 확인해 주세요.");

    return mutate({
      pathParameters: { id: parsed.data.userId },
      responseSchema: null,
      revalidatePaths: [],
      successMessage: "사용자를 삭제했습니다.",
    });
  });
}

export async function updateUserAction(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  const operationId = "USR-08" as const;
  return runAdminMutationAction(operationId, ({ mutate }) => {
    const parsed = userUpdateFormSchema.safeParse({
      userId: formData.get("userId"),
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      introduction: formData.get("introduction"),
    });
    if (!parsed.success) {
      return adminActionFailure("사용자 정보를 확인해 주세요.");
    }

    const { userId, ...body } = parsed.data;
    return mutate({
      body,
      pathParameters: { id: userId },
      responseSchema: adminUserDetailSchema,
      revalidatePaths: ["/users", `/users/${userId}`],
      successMessage: "사용자 정보를 수정했습니다.",
    });
  });
}

export async function applySanctionAction(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  const operationId = "USR-05" as const;
  return runAdminMutationAction(operationId, ({ mutate }) => {
    const parsed = sanctionFormSchema.safeParse({
      userId: formData.get("userId"),
      sanctionType: formData.get("sanctionType"),
      reason: formData.get("reason"),
      expiresAt: formData.get("expiresAt"),
      reportId: formData.get("reportId"),
    });
    if (!parsed.success) return adminActionFailure("제재 입력값을 확인해 주세요.");

    const body: AdminJsonBody = {
      sanctionType: parsed.data.sanctionType,
      reason: parsed.data.reason,
      ...(parsed.data.expiresAt === undefined
        ? {}
        : { expiresAt: parsed.data.expiresAt }),
      ...(parsed.data.reportId === undefined
        ? {}
        : { reportId: parsed.data.reportId }),
    };
    return mutate({
      body,
      pathParameters: { id: parsed.data.userId },
      responseSchema: sanctionSchema,
      revalidatePaths: [],
      successMessage: "제재를 적용했습니다.",
    });
  });
}

export async function approveStudentAction(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  const operationId = "USR-06" as const;
  return runAdminMutationAction(operationId, async ({ mutate, read }) => {
    const parsed = userMutationFormSchema.safeParse({
      userId: formData.get("userId"),
    });
    if (!parsed.success) return adminActionFailure("사용자 ID를 확인해 주세요.");

    const targetFailure = await validateStudentTarget(parsed.data.userId, read);
    if (targetFailure !== null) return targetFailure;
    return mutate({
      pathParameters: { id: parsed.data.userId },
      responseSchema: studentProfileSchema,
      revalidatePaths: [],
      successMessage: "학생 인증을 승인했습니다.",
    });
  });
}

export async function rejectStudentAction(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  const operationId = "USR-07" as const;
  return runAdminMutationAction(operationId, async ({ mutate, read }) => {
    const parsed = studentRejectionFormSchema.safeParse({
      userId: formData.get("userId"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) return adminActionFailure("반려 사유를 입력해 주세요.");

    const targetFailure = await validateStudentTarget(parsed.data.userId, read);
    if (targetFailure !== null) return targetFailure;
    return mutate({
      body: { reason: parsed.data.reason },
      pathParameters: { id: parsed.data.userId },
      responseSchema: studentProfileSchema,
      revalidatePaths: [],
      successMessage: "학생 인증을 반려했습니다.",
    });
  });
}
