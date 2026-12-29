import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  adminActionSuccess,
  type AdminActionResult,
  type AdminActionError,
  type AdminActionSuccess,
  type AdminDataActionResult,
} from "@/lib/actions/result";
import { AdminApiError, adminApiFailureResult } from "@/lib/api/errors";
import type {
  AdminMutationOperationId,
  AdminReadOperationId,
} from "@/lib/api/operations";
import {
  type AdminPathParameters,
  type AdminQuery,
} from "@/lib/api/request-path";
import {
  executeAdminJson,
  executeAdminNoContent,
  type AdminJsonBody,
} from "@/lib/api/transport";
import {
  authorizeAdminSessionForOperation,
  requireAuthorizedAdminSession,
} from "@/lib/auth/authorize";
import type { MemberAuditReason } from "@/features/users/kakao-sync-contracts";
import { AdminAuthError } from "@/lib/auth/errors";
import { refreshAdminSession } from "@/lib/auth/refresh";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import {
  clearAdminSession,
  commitAdminSession,
} from "@/lib/auth/session";
import type { AdminSessionInput } from "@/lib/auth/session-schema";

export type { AdminJsonBody, AdminJsonValue } from "@/lib/api/transport";

type AdminApiSession = Pick<AdminSessionInput, "adminRole" | "accessToken">;

type AdminRequestBase = {
  readonly pathParameters?: AdminPathParameters;
  readonly query?: AdminQuery;
};

export type AdminReadRequest<Schema extends z.ZodType> = AdminRequestBase & {
  readonly operationId: AdminReadOperationId;
  readonly auditReason?: MemberAuditReason;
  readonly responseSchema: Schema;
  readonly returnTo: string;
};

export type AdminMutationRequest = AdminRequestBase & {
  readonly operationId: AdminMutationOperationId;
  readonly body?: AdminJsonBody;
  readonly idempotencyKey?: string;
  readonly responseSchema: z.ZodType | null;
  readonly revalidatePaths: readonly string[];
  readonly revalidateOnConflict?: boolean;
  readonly successMessage: string;
};

type AdminMutationExecutionRequest = Omit<
  AdminMutationRequest,
  "operationId"
>;

export type AdminDataMutationExecutionRequest<Schema extends z.ZodType> = Omit<AdminMutationExecutionRequest, "responseSchema"> & { readonly responseSchema: Schema };

export type AdminMutationActionContext = {
  readonly mutateWithData: <Schema extends z.ZodType>(
    request: AdminDataMutationExecutionRequest<Schema>,
  ) => Promise<AdminDataActionResult<z.output<Schema>>>;
  readonly mutate: (
    request: AdminMutationExecutionRequest,
  ) => Promise<AdminActionResult>;
  readonly read: <Schema extends z.ZodType>(
    request: AdminReadRequest<Schema>,
  ) => Promise<z.output<Schema>>;
};

function refreshRedirect(returnTo: string): never {
  const search = new URLSearchParams({ returnTo: normalizeReturnTo(returnTo) });
  redirect(`/auth/refresh?${search.toString()}`);
}

// Reads never replay in a Server Component; the refresh route owns cookie rotation.
export async function readAdminApi<Schema extends z.ZodType>(
  request: AdminReadRequest<Schema>,
): Promise<z.output<Schema>> {
  let authorized;
  try {
    authorized = await requireAuthorizedAdminSession(request.operationId);
  } catch (cause) {
    if (cause instanceof AdminAuthError) refreshRedirect(request.returnTo);
    throw cause;
  }
  return readAdminApiWithSession(request, authorized.session);
}

async function readAdminApiWithSession<Schema extends z.ZodType>(
  request: AdminReadRequest<Schema>,
  session: AdminSessionInput,
): Promise<z.output<Schema>> {
  authorizeAdminSessionForOperation(request.operationId, session);
  try {
    return await executeAdminJson({
      request: { ...request, session },
      responseSchema: request.responseSchema,
    });
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 401) {
      refreshRedirect(request.returnTo);
    }
    throw cause;
  }
}

async function executeMutation(
  request: AdminMutationRequest,
  session: AdminApiSession,
): Promise<unknown> {
  const execution = { ...request, session };
  if (request.responseSchema === null) {
    await executeAdminNoContent(execution);
    return;
  }
  return executeAdminJson({
    request: execution,
    responseSchema: request.responseSchema,
  });
}

function assertMutationPaths(operationId: AdminMutationOperationId, paths: readonly string[]): void {
  for (const path of paths) {
    if (path.includes("?") || normalizeReturnTo(path) !== path) {
      throw new AdminApiError({ kind: "request", operationId });
    }
  }
}

function revalidateMutationPaths(operationId: AdminMutationOperationId, paths: readonly string[]): void {
  assertMutationPaths(operationId, paths);
  for (const path of paths) revalidatePath(path);
}

function mutationFailure(
  request: AdminMutationRequest,
  error: AdminApiError,
): AdminActionError {
  if (request.revalidateOnConflict && error.status === 409) {
    revalidateMutationPaths(request.operationId, request.revalidatePaths);
  }
  return adminApiFailureResult(error);
}

async function clearFailedRefresh(
  request: AdminMutationRequest,
  status: number | undefined,
  cause: Error,
): Promise<AdminActionError> {
  try {
    await clearAdminSession();
  } catch (clearCause) {
    if (clearCause instanceof Error) {
      return adminApiFailureResult(new AdminApiError({
        kind: "unexpected",
        operationId: request.operationId,
        cause: clearCause,
      }));
    }
    throw clearCause;
  }
  return adminApiFailureResult(new AdminApiError({
    kind: "refresh",
    operationId: request.operationId,
    status,
    cause,
  }));
}

async function refreshAndReplay<Success extends AdminActionSuccess>(
  request: AdminMutationRequest,
  onSuccess: (value: unknown) => Success,
): Promise<Success | AdminActionError> {
  // This helper is called only after the first 401 and performs exactly one replay.
  let refreshed;
  try {
    refreshed = await refreshAdminSession();
  } catch (cause) {
    if (cause instanceof Error) {
      return adminApiFailureResult(new AdminApiError({
        kind: "unexpected",
        operationId: request.operationId,
        cause,
      }));
    }
    throw cause;
  }
  if (!refreshed.ok) {
    return clearFailedRefresh(
      request,
      refreshed.error.upstreamStatus,
      refreshed.error,
    );
  }
  try {
    await commitAdminSession(refreshed.sealedSession);
  } catch (cause) {
    if (cause instanceof Error) {
      return clearFailedRefresh(request, undefined, cause);
    }
    throw cause;
  }
  authorizeAdminSessionForOperation(request.operationId, refreshed.session);
  try {
    const data = await executeMutation(request, refreshed.session);
    revalidateMutationPaths(request.operationId, request.revalidatePaths);
    return onSuccess(data);
  } catch (cause) {
    if (cause instanceof AdminApiError) return mutationFailure(request, cause);
    if (cause instanceof Error) {
      return adminApiFailureResult(new AdminApiError({
        kind: "unexpected",
        operationId: request.operationId,
        cause,
      }));
    }
    throw cause;
  }
}

async function mutateAdminApiWithSession<Success extends AdminActionSuccess>(
  request: AdminMutationRequest,
  session: AdminApiSession,
  onSuccess: (value: unknown) => Success,
): Promise<Success | AdminActionError> {
  try {
    // Reject invalid route configuration before an irreversible upstream write.
    assertMutationPaths(request.operationId, request.revalidatePaths);
    const data = await executeMutation(request, session);
    revalidateMutationPaths(request.operationId, request.revalidatePaths);
    return onSuccess(data);
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 401) {
      return refreshAndReplay(request, onSuccess);
    }
    if (cause instanceof AdminApiError) return mutationFailure(request, cause);
    if (cause instanceof Error) {
      return adminApiFailureResult(new AdminApiError({
        kind: "unexpected",
        operationId: request.operationId,
        cause,
      }));
    }
    throw cause;
  }
}

export function createAdminMutationActionContext(
  operationId: AdminMutationOperationId,
  session: AdminSessionInput,
): AdminMutationActionContext {
  return {
    mutateWithData: <Schema extends z.ZodType>(request: AdminDataMutationExecutionRequest<Schema>) =>
      mutateAdminApiWithSession({ ...request, operationId }, session, (value) => ({
        kind: "success" as const,
        message: request.successMessage,
        // executeMutation parsed exactly this request's schema. Do not reapply transforms.
        data: value as z.output<Schema>,
      })),
    mutate: (request) =>
      mutateAdminApiWithSession(
        { ...request, operationId },
        session,
        () => adminActionSuccess(request.successMessage),
      ),
    read: (request) => readAdminApiWithSession(request, session),
  };
}
