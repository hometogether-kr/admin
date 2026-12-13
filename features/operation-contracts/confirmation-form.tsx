"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import type { StudentApplicationDetail } from "@/lib/api/operation-schemas";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import type { OperationSchedule } from "@/features/operation/schemas";
import { linkClass } from "@/features/operation/ui";
import {
  applicationHref,
  processingLabels,
  applicationLinkLabels,
  type ApplicationAcceptance,
} from "@/features/operation-applications/models";
import { confirmApplication } from "./actions";
import { confirmationState, contractHref } from "./models";
import { confirmationTerms } from "./terms";
import { TermsFields, TermsSummary } from "./terms-fields";
export function ApplicationConfirmation({
  application,
  schedule,
}: {
  readonly application: StudentApplicationDetail;
  readonly schedule: OperationSchedule;
}) {
  const room = schedule.operatingRoom!;
  const [result, action, pending] = useActionState(
    confirmApplication.bind(null, application.id, room.id),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [baseline] = useState(application);
  const [draft, setDraft] = useState(() => confirmationTerms(room));
  const [acceptance, setAcceptance] = useState<ApplicationAcceptance>(null);
  const { current, needsAcknowledgment, canConfirm } = confirmationState(
    application,
    baseline.version,
    result,
    acceptance,
  );
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const disabled =
    pending ||
    needsAcknowledgment ||
    !canConfirm ||
    room.scheduleHold.active ||
    schedule.moveInAvailability.state === "unknown";
  function submit() {
    confirmed.current = true;
    form.current?.requestSubmit();
    confirmed.current = false;
  }
  return (
    <form
      action={action}
      ref={form}
      aria-busy={pending}
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
      onReset={(e) => e.preventDefault()}
      onSubmit={(e) => {
        if (disabled || !confirmed.current) e.preventDefault();
      }}
    >
      <ActionFeedback result={result} />
      <p>
        신청자: {current.applicantName} · {current.phone}
      </p>
      <p>
        연결 게스트:{" "}
        {current.customer
          ? `${current.customer.name} · ${current.customer.phone}`
          : "미연결"}
      </p>
      <p>
        처리 상태: {processingLabels[current.processingStatus]} ·{" "}
        {applicationLinkLabels[current.linkStatus]} · 버전 {current.version}
      </p>
      <p>
        계약할 방: {room.name} · 호스트: {room.host.name}
      </p>
      {current.contract && (
        <Alert variant="info">
          이미 연결된 계약이 있습니다.{" "}
          <Link className={linkClass} href={contractHref(current.contract.id)}>
            기존 계약의 기간·실제 금액 확인
          </Link>
        </Alert>
      )}
      {!canConfirm && (
        <Alert variant="warning">
          고객 연결된 접수 신청만 확정할 수 있습니다. 이미 확정·이탈한 신청은
          기존 계약과 신청 상태를 확인해 주세요.
        </Alert>
      )}
      {needsAcknowledgment && (
        <div className="grid gap-3 rounded-control border border-line p-4">
          <Alert variant="warning">
            다른 변경이 반영됐습니다. 계약 입력은 유지했습니다. 최신 신청과 연결
            고객을 확인한 뒤 다시 요청해 주세요.
          </Alert>
          <p>
            처리 상태: {processingLabels[baseline.processingStatus]} →{" "}
            {processingLabels[current.processingStatus]}
          </p>
          <p>
            연결 고객:{" "}
            {baseline.customer
              ? `${baseline.customer.name} (${baseline.customer.id})`
              : "없음"}{" "}
            →{" "}
            {current.customer
              ? `${current.customer.name} (${current.customer.id})`
              : "없음"}
          </p>
          <TermsSummary room={room} draft={draft} confirmation />
          <Button
            disabled={pending}
            onClick={() => setAcceptance({ result, version: current.version })}
          >
            최신 신청·고객을 확인했습니다
          </Button>
        </div>
      )}
      <Link
        className={linkClass}
        href={applicationHref(current.id)}
        target="_blank"
        rel="noopener noreferrer"
      >
        신청 정보·고객 연결 확인 (새 창)
      </Link>
      <Alert variant="warning">
        계약 확정 시 신청이 계약 상태로 바뀌고, 연결 고객이 거주 중으로
        변경됩니다. 겹치는 미수락 온라인 요청은 자동 취소될 수 있습니다.
      </Alert>
      <input type="hidden" name="expectedVersion" value={current.version} />
      <TermsFields
        room={room}
        draft={draft}
        onChange={setDraft}
        disabled={pending || !canConfirm}
        confirmation
      />
      <ConfirmDialog
        id="application-contract-confirm"
        title="입주신청을 계약으로 확정할까요?"
        description={`${current.customer?.name ?? "미연결 고객"} / ${room.name} / 호스트 ${room.host.name}. 입력한 조건으로 계약이 생성됩니다.`}
        triggerLabel={pending ? "확정 중..." : "신청 계약 확정"}
        confirmLabel="계약 생성·신청 확정"
        onConfirm={submit}
        disabled={disabled}
      >
        <TermsSummary room={room} draft={draft} confirmation />
      </ConfirmDialog>
    </form>
  );
}
