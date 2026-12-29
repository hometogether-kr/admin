import "server-only";

import { readAdminApi } from "@/lib/api/client";
import { AdminApiError } from "@/lib/api/errors";
import type { UserId } from "./contracts";
import {
  memberDetailSchema,
  memberLinkCandidatesSchema,
  memberLinkRequestListSchema,
  memberPageSchema,
  type MemberAuditReason,
  type parseMemberSearch,
} from "./kakao-sync-contracts";
import { getUser, getUsers } from "./queries";

export async function getMemberPage(
  query: ReturnType<typeof parseMemberSearch>,
) {
  try {
    return await readAdminApi({
      operationId: "USR-10",
      query,
      responseSchema: memberPageSchema,
      returnTo: "/users",
    });
  } catch (error) {
    // API returns 404 for the collection while Kakao Sync is disabled.
    if (error instanceof AdminApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getMemberScreen(
  id: UserId,
  auditReason?: MemberAuditReason,
) {
  try {
    return { kind: "legacy", user: await getUser(id) } as const;
  } catch (error) {
    if (
      !(
        error instanceof AdminApiError &&
        error.status === 409 &&
        error.code === "MEMBER_MANAGEMENT_VERSION_REQUIRED"
      )
    )
      throw error;
  }

  if (!auditReason) return { kind: "audit-required" } as const;
  const user = await readAdminApi({
    operationId: "USR-11",
    pathParameters: { id },
    auditReason,
    responseSchema: memberDetailSchema,
    returnTo: `/users/${id}?auditReason=${auditReason}`,
  });
  // The audited detail omits role. Preserve student verification via the existing role source.
  const role = (await getUsers()).find((member) => member.id === user.id)?.role;
  return { kind: "kakao-sync", user, role } as const;
}

export async function getMemberLinkRequests() {
  try {
    return await readAdminApi({
      operationId: "USR-14",
      responseSchema: memberLinkRequestListSchema,
      returnTo: "/users/link-requests",
    });
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getMemberLinkCandidates(requestId: string) {
  try {
    return await readAdminApi({
      operationId: "USR-15",
      pathParameters: { id: requestId },
      responseSchema: memberLinkCandidatesSchema,
      returnTo: `/users/link-requests?requestId=${requestId}`,
    });
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) return null;
    throw error;
  }
}
