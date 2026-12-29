import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { displayOptionalText } from "@/features/users/formatters";
import { KakaoSyncMemberDetail } from "@/features/users/kakao-sync-member-detail";
import {
  memberAuditReasonLabels,
  memberAuditReasonSchema,
} from "@/features/users/kakao-sync-contracts";
import { getMemberScreen } from "@/features/users/kakao-sync-queries";
import { UserMutationReceipt } from "@/features/users/mutation-receipt";
import { SanctionHistory } from "@/features/users/sanction-history";
import { SuperAdminActions } from "@/features/users/super-admin-actions";
import { UserSummary } from "@/features/users/user-summary";
import { UserEditForm } from "@/features/users/user-edit-form";
import { VerificationActions } from "@/features/users/verification-actions";
import { userIdSchema, type UserId } from "@/features/users/contracts";
import { getUserSanctions } from "@/features/users/queries";
import { AdminApiError } from "@/lib/api/errors";
import { requireAdminSession } from "@/lib/auth/session";

type UserDetailPageProps = {
  readonly params: Promise<{ readonly id: string }>;
  readonly searchParams: Promise<{ readonly auditReason?: string | string[] }>;
};

async function getUserOrNotFound(userId: UserId, auditReason: unknown) {
  const reason = memberAuditReasonSchema.safeParse(auditReason);
  try {
    return await getMemberScreen(
      userId,
      reason.success ? reason.data : undefined,
    );
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 404) notFound();
    throw cause;
  }
}

function BackToUsers() {
  return (
    <Link
      className="admin-focus font-semibold text-brand underline-offset-4 hover:underline"
      href="/users"
    >
      사용자 목록으로 돌아가기
    </Link>
  );
}

export default async function UserDetailPage({
  params,
  searchParams,
}: UserDetailPageProps) {
  const [{ id }, { auditReason }] = await Promise.all([params, searchParams]);
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const [screen, session] = await Promise.all([
    getUserOrNotFound(parsedId.data, auditReason),
    requireAdminSession(),
  ]);
  if (screen.kind === "audit-required") {
    return (
      <div className="grid gap-6">
        <PageHeader title="회원 상세 열람" eyebrow={<BackToUsers />} />
        <form
          action={`/users/${parsedId.data}`}
          className="grid max-w-xl gap-3 rounded-panel border border-line-subtle bg-surface p-4 sm:flex sm:items-end"
        >
          <Select
            id="member-audit-reason"
            name="auditReason"
            label="개인정보 열람 사유"
            required
            defaultValue=""
            options={[
              { value: "", label: "사유 선택", disabled: true },
              ...memberAuditReasonSchema.options.map((value) => ({
                value,
                label: memberAuditReasonLabels[value],
              })),
            ]}
          />
          <Button type="submit">회원 상세 열람</Button>
        </form>
      </div>
    );
  }

  const { user } = screen;
  const role = screen.kind === "legacy" ? screen.user.role : screen.role;
  const isSuperAdmin = session.adminRole === "super";
  const sanctions = isSuperAdmin ? await getUserSanctions(user.id) : null;
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow={<BackToUsers />}
        title={displayOptionalText(user.name)}
      />
      <UserMutationReceipt surface="detail" userId={user.id} />
      {screen.kind === "kakao-sync" ? (
        <KakaoSyncMemberDetail user={screen.user} />
      ) : (
        <>
          <UserSummary user={screen.user} />
          {isSuperAdmin ? <UserEditForm user={screen.user} /> : null}
        </>
      )}
      {role === "student" ? <VerificationActions userId={user.id} /> : null}
      {isSuperAdmin ? (
        <SuperAdminActions
          canDelete={session.sub !== user.id}
          userId={user.id}
        />
      ) : null}
      {sanctions === null ? null : <SanctionHistory sanctions={sanctions} />}
    </div>
  );
}
