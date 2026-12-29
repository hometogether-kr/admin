import "server-only";
import { readBoundedPdf } from "@/features/host-contracts/pdf-response";

import ky, { TimeoutError, type Options } from "ky";
import { z } from "zod";

import { memberAuditReasonSchema, type MemberAuditReason } from "@/features/users/kakao-sync-contracts";
import { AdminApiError, adminApiStatusError } from "@/lib/api/errors";
import { IDEMPOTENT_OPERATION_IDS, type AdminOperationId } from "@/lib/api/operations";
import {
  buildAdminOperationPath,
  buildAdminSearchParams,
  type AdminPathParameters,
  type AdminQuery,
} from "@/lib/api/request-path";
import { authorizeAdminSessionForOperation } from "@/lib/auth/authorize";
import type { AdminSessionInput } from "@/lib/auth/session-schema";
import { env } from "@/lib/env";

export type AdminJsonValue =
  | null
  | boolean
  | number
  | string
  | readonly AdminJsonValue[]
  | { readonly [key: string]: AdminJsonValue };

export type AdminJsonBody = Readonly<Record<string, AdminJsonValue>>;

type AdminApiSession = Pick<AdminSessionInput, "adminRole" | "accessToken">;

export type AdminTransportRequest = {
  readonly operationId: AdminOperationId;
  readonly session: AdminApiSession;
  readonly pathParameters?: AdminPathParameters;
  readonly query?: AdminQuery;
  readonly body?: AdminJsonBody;
  readonly idempotencyKey?: string;
  readonly auditReason?: MemberAuditReason;
};

const adminApi = ky.create({
  baseUrl: env.ADMIN_API_BASE_URL,
  cache: "no-store",
  credentials: "omit",
  headers: { Accept: "application/json" },
  redirect: "manual",
  retry: 0,
  throwHttpErrors: false,
  timeout: 10_000,
});

function requestOptions(request: AdminTransportRequest): Options {
  const operation = authorizeAdminSessionForOperation(
    request.operationId,
    request.session,
  );
  const requiresKey = IDEMPOTENT_OPERATION_IDS.some((id) => id === operation.id);
  const key = z.uuid().safeParse(request.idempotencyKey);
  if ((requiresKey && !key.success) || (!requiresKey && request.idempotencyKey !== undefined)) {
    throw new AdminApiError({ kind: "request", operationId: operation.id });
  }
  if (operation.domain.startsWith("operation") && operation.body.some((field) => field === "expectedVersion")) {
    const version = z.number().int().min(1).max(2_147_483_647).safeParse(request.body?.expectedVersion);
    if (!version.success) throw new AdminApiError({ kind: "request", operationId: operation.id });
  }
  const auditReason = memberAuditReasonSchema.safeParse(request.auditReason);
  if (
    (operation.id === "USR-11" && !auditReason.success) ||
    (operation.id !== "USR-11" && request.auditReason !== undefined)
  ) {
    throw new AdminApiError({ kind: "request", operationId: operation.id });
  }
  const searchParams = buildAdminSearchParams(operation, request.query);
  return {
    method: operation.method,
    headers: {
      Authorization: `Bearer ${request.session.accessToken}`,
      ...(requiresKey && key.success ? { "Idempotency-Key": key.data.toLowerCase() } : {}),
      ...(auditReason.success ? { "X-Audit-Reason": auditReason.data } : {}),
    },
    ...(searchParams === undefined ? {} : { searchParams }),
    ...(request.body === undefined ? {} : { json: request.body }),
  };
}

async function responseFor(request: AdminTransportRequest): Promise<Response> {
  // The bearer token is attached only at this server-only upstream boundary.
  const operation = authorizeAdminSessionForOperation(
    request.operationId,
    request.session,
  );
  const path = buildAdminOperationPath(operation, request.pathParameters);
  const options = requestOptions(request);
  try {
    return await adminApi(path, options);
  } catch (cause) {
    if (cause instanceof TimeoutError) {
      throw new AdminApiError({ kind: "timeout", operationId: operation.id, cause });
    }
    if (cause instanceof Error) {
      throw new AdminApiError({
        kind: "transport",
        operationId: operation.id,
        cause,
      });
    }
    throw cause;
  }
}

export async function executeAdminJson<Schema extends z.ZodType>(
  input: {
    readonly request: AdminTransportRequest;
    readonly responseSchema: Schema;
  },
): Promise<z.output<Schema>> {
  const operation = authorizeAdminSessionForOperation(
    input.request.operationId,
    input.request.session,
  );
  if (operation.successStatus === 204) {
    throw new AdminApiError({ kind: "request", operationId: operation.id });
  }
  const response = await responseFor(input.request);
  if (response.status !== operation.successStatus) {
    throw await adminApiStatusError(response, input.request.operationId, input.request.pathParameters?.id);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    if (cause instanceof Error) {
      throw new AdminApiError({
        kind: "invalidJson",
        operationId: operation.id,
        status: response.status,
        cause,
      });
    }
    throw cause;
  }
  const parsed = input.responseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AdminApiError({
      kind: "schema",
      operationId: operation.id,
      status: response.status,
      cause: parsed.error,
    });
  }
  return parsed.data;
}

export async function executeAdminNoContent(
  request: AdminTransportRequest,
): Promise<void> {
  const operation = authorizeAdminSessionForOperation(
    request.operationId,
    request.session,
  );
  if (operation.successStatus !== 204) {
    throw new AdminApiError({ kind: "request", operationId: operation.id });
  }
  const response = await responseFor(request);
  if (response.status !== operation.successStatus) {
    throw await adminApiStatusError(response, request.operationId, request.pathParameters?.id);
  }
}

// Binary contracts share the same server-only auth/path boundary as JSON calls.
export async function executeAdminPdf(request: AdminTransportRequest): Promise<Uint8Array> {
  if (request.operationId !== 'HCT-07') throw new AdminApiError({kind:'request',operationId:request.operationId});
  const response=await responseFor(request);
  if(response.status!==200) throw await adminApiStatusError(response,request.operationId);
  try {return await readBoundedPdf(response);} catch(cause) {
    throw new AdminApiError({kind:'schema',operationId:request.operationId,cause:cause instanceof Error?cause:undefined});
  }
}
