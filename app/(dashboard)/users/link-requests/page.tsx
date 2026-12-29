import Link from "next/link";
import { z } from "zod";

import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TableShell } from "@/components/ui/table-shell";
import { customerHref } from "@/features/operation/query-state";
import { linkClass, Section } from "@/features/operation/ui";
import { formatUserDateTime } from "@/features/users/formatters";
import { approveMemberLinkAction } from "@/features/users/kakao-sync-actions";
import {
  getMemberLinkCandidates,
  getMemberLinkRequests,
} from "@/features/users/kakao-sync-queries";
import { MemberActionForm } from "@/features/users/member-action-form";

export default async function MemberLinkRequestsPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly requestId?: string | string[] }>;
}) {
  const [requests, params] = await Promise.all([
    getMemberLinkRequests(),
    searchParams,
  ]);
  const parsed = z.uuid().safeParse(params.requestId);
  const selected = parsed.success
    ? requests?.items.find((item) => item.id === parsed.data)
    : undefined;
  const review = selected ? await getMemberLinkCandidates(selected.id) : null;
  const candidate =
    review?.canApprove &&
    review.candidates.length === 1 &&
    !review.candidates[0].linked
      ? review.candidates[0]
      : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="운영 고객 연결 요청"
        eyebrow={
          <Link className={linkClass} href="/users">
            사용자 목록으로 돌아가기
          </Link>
        }
      />
      {requests === null ? (
        <EmptyState
          title="운영 고객 연결을 사용할 수 없습니다"
          description="카카오싱크가 활성화되면 회원의 연결 요청이 표시됩니다."
        />
      ) : (
        <TableShell
          caption="운영 고객 연결 대기 목록"
          columns={[
            { key: "member", label: "회원번호", kind: "identifier" },
            { key: "received", label: "접수 일시" },
            { key: "action", label: "작업", kind: "actions" },
          ]}
          empty="검토할 연결 요청이 없습니다."
          rows={requests.items.map((item) => ({
            key: item.id,
            cells: [
              <Link
                key="member"
                className={linkClass}
                href={`/users/${item.userId}`}
                prefetch={false}
              >
                {item.userId}
              </Link>,
              <time key="received" dateTime={item.createdAt}>
                {formatUserDateTime(item.createdAt)}
              </time>,
              <Link
                key="review"
                className={linkClass}
                href={`/users/link-requests?requestId=${item.id}#review`}
                prefetch={false}
                aria-current={selected?.id === item.id ? "true" : undefined}
              >
                후보 검토
              </Link>,
            ],
          }))}
        />
      )}
      {parsed.success && !review && requests !== null ? (
        <Alert>이 요청은 이미 처리됐거나 현재 대기 목록에 없습니다.</Alert>
      ) : null}
      {selected && review ? (
        <div className="grid gap-4 scroll-mt-6" id="review">
          <Section title="운영 고객 후보">
            <TableShell
              caption="운영 고객 후보"
              columns={[
                { key: "customer", label: "운영 고객" },
                { key: "state", label: "연결 상태" },
              ]}
              empty="이름과 전화번호가 일치하는 운영 고객이 없습니다."
              rows={review.candidates.map((item) => ({
                key: item.id,
                cells: [
                  <Link
                    key="customer"
                    className={linkClass}
                    href={customerHref(item.id)}
                    prefetch={false}
                  >
                    {item.name}
                  </Link>,
                  item.linked ? "연결됨" : "연결 전",
                ],
              }))}
            />
            {candidate ? (
              <MemberActionForm
                key={selected.id}
                action={approveMemberLinkAction}
                submitLabel="연결 승인"
              >
                <input type="hidden" name="linkRequestId" value={selected.id} />
                <input type="hidden" name="customerId" value={candidate.id} />
                <Select
                  id="member-link-method"
                  name="verificationMethod"
                  label="본인 확인 수단"
                  required
                  defaultValue=""
                  options={[
                    { value: "", label: "확인 수단 선택", disabled: true },
                    {
                      value: "EXISTING_CONTACT_AND_CONTRACT",
                      label: "기존 연락 경로와 계약 기록",
                    },
                    {
                      value: "EXISTING_CONTACT_AND_CONSULTATION",
                      label: "기존 연락 경로와 상담 기록",
                    },
                  ]}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    id="member-link-verification"
                    name="verificationId"
                    label="본인 확인 기록 ID"
                    required
                  />
                  <Input
                    id="member-link-consent"
                    name="consentRecordId"
                    label="회원 연결 동의 기록 ID"
                    required
                  />
                </div>
              </MemberActionForm>
            ) : (
              <Alert title="승인 보류" variant="warning">
                운영 고객이 한 명이고 기존 연결이 없는 경우에 승인할 수
                있습니다.
              </Alert>
            )}
          </Section>
        </div>
      ) : null}
    </div>
  );
}
