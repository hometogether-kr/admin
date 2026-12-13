"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { OfflineContractDetail } from "@/lib/api/operation-schemas";
import type { OperationSchedule } from "@/features/operation/schemas";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { linkClass } from "@/features/operation/ui";
import { customerHref } from "@/features/operation/query-state";
import {
  money,
  contractStates,
  label,
} from "@/features/operation/presentation";
import { contractHref } from "./models";
import { emptyTerms } from "./terms";
import { TermsFields, TermsSummary } from "./terms-fields";
import { registerSuccessor } from "./successor-actions";
import {
  successorEligibility,
  successorLabels,
  predecessorBoundary,
  type SuccessorMode,
} from "./successor-models";
export function SuccessorRegistration({
  previous,
  mode,
  schedule,
  initialKey,
}: {
  readonly previous: OfflineContractDetail;
  readonly mode: SuccessorMode;
  readonly schedule: OperationSchedule;
  readonly initialKey: string;
}) {
  const [key, setKey] = useState(initialKey);
  return (
    <SuccessorForm
      key={key}
      previous={previous}
      mode={mode}
      schedule={schedule}
      requestKey={key}
      onNew={() => setKey(crypto.randomUUID())}
    />
  );
}
function SuccessorForm({
  previous,
  mode,
  schedule,
  requestKey,
  onNew,
}: {
  readonly previous: OfflineContractDetail;
  readonly mode: SuccessorMode;
  readonly schedule: OperationSchedule;
  readonly requestKey: string;
  readonly onNew: () => void;
}) {
  const router = useRouter();
  const room = schedule.operatingRoom!;
  const [result, action, pending] = useActionState(
    registerSuccessor.bind(null, previous.id, mode, room.id, requestKey),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [baseline] = useState(previous);
  const [acceptedVersion, setAcceptedVersion] = useState(previous.version);
  const eligibility = successorEligibility(previous, mode, room);
  const [draft, setDraft] = useState(() => ({
    ...emptyTerms(),
    startDate: eligibility.minStart ?? "",
  }));
  const needsAcknowledgment = previous.version !== acceptedVersion;
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const disabled =
    pending ||
    needsAcknowledgment ||
    !eligibility.allowed ||
    schedule.moveInAvailability.state === "unknown" ||
    !eligibility.minStart ||
    draft.startDate < eligibility.minStart;
  function submit() {
    confirmed.current = true;
    form.current?.requestSubmit();
    confirmed.current = false;
  }
  if (result.kind === "success")
    return (
      <div className="grid gap-4 rounded-panel border border-line bg-surface p-5">
        <ActionFeedback result={result} />
        <p>
          이전 계약:{" "}
          <Link className={linkClass} href={contractHref(previous.id)}>
            {previous.id}
          </Link>
        </p>
        <p>
          생성된 후속 계약:{" "}
          <Link className={linkClass} href={contractHref(result.data.id)}>
            {result.data.id}
          </Link>
        </p>
        <p>
          {result.data.guest?.name ?? "게스트"} ·{" "}
          {result.data.operatingRoom?.name ?? "운영 방"} ·{" "}
          {result.data.startDate} ~ {result.data.plannedEndDate}
        </p>
        <p>
          실제 등록 금액: 월세 {money(result.data.monthlyRentKrw)} / 관리비{" "}
          {money(result.data.managementFeeKrw)} / 퇴실비{" "}
          {money(result.data.exitFeeKrw)} / 보증금{" "}
          {money(result.data.depositKrw)}
        </p>
        <Alert variant="info">
          이전 계약은 자동 종료하지 않았습니다. 다음 재계약·방 이동은 생성된
          후속 계약 상세에서 시작해 주세요.
        </Alert>
        {result.data.guest && (
          <Link className={linkClass} href={customerHref(result.data.guest.id)}>
            게스트 계약 이력 확인
          </Link>
        )}
      </div>
    );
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
      <div className="flex flex-wrap items-center gap-3">
        <p>
          이전 계약: {label(previous.state, contractStates)} · 버전{" "}
          {previous.version}
        </p>
        <Button disabled={pending} onClick={() => router.refresh()}>
          최신 이전 계약·일정 조회
        </Button>
      </div>
      <p>
        게스트: {previous.guest?.name ?? "미확인"} / 이전 방:{" "}
        {previous.operatingRoom?.name ?? "미확인"} / 대상 방: {room.name} ·
        호스트: {room.host.name}
      </p>
      <p>
        이전 계약의 API 검사 기준 확보 종료일:{" "}
        {predecessorBoundary(previous) ?? "미확인"} / 새 입주일:{" "}
        {eligibility.minStart ?? "확인 필요"} 이후
      </p>
      {!eligibility.allowed && (
        <Alert variant="warning">{eligibility.reason}</Alert>
      )}
      {schedule.moveInAvailability.state === "unknown" && (
        <Alert variant="warning">
          대상 방의 입주 가능일이 확인 중이므로 지금은 등록할 수 없습니다.
        </Alert>
      )}
      {draft.startDate &&
        eligibility.minStart &&
        draft.startDate < eligibility.minStart && (
          <Alert variant="error">
            입주일은 이전 계약 확보 종료일 다음 날 이후로 지정해 주세요.
          </Alert>
        )}
      {needsAcknowledgment && (
        <div className="grid gap-3 rounded-control border border-line p-4">
          <Alert variant="warning">
            이전 계약의 새 버전이 반영됐습니다. 입력은 유지했습니다. 최신 조건을
            확인한 뒤 다시 전송해 주세요.
          </Alert>
          <p>
            상태: {label(baseline.state, contractStates)} →{" "}
            {label(previous.state, contractStates)}
          </p>
          <p>
            검사 기준 확보 종료일: {predecessorBoundary(baseline) ?? "미확인"} →{" "}
            {predecessorBoundary(previous) ?? "미확인"} / 내 입주일:{" "}
            {draft.startDate || "미입력"}
          </p>
          <p>
            게스트: {baseline.guest?.name ?? "미확인"} →{" "}
            {previous.guest?.name ?? "미확인"}
          </p>
          <Button
            disabled={pending}
            onClick={() => setAcceptedVersion(previous.version)}
          >
            최신 이전 계약을 확인했습니다
          </Button>
        </div>
      )}
      <Alert variant="warning">
        이전 계약을 자동 종료하지 않습니다. 더 이른 날짜에 이동하려면 이전
        계약의 종료·중도 퇴실을 먼저 처리해 주세요. 새 계약 확정 시 겹치는
        미수락 온라인 요청이 자동 취소될 수 있습니다.
      </Alert>
      <p className="text-compact text-ink-subtle">
        금액은 이전 계약에서 자동 복사하지 않고 대상 방 기준으로 설정합니다.
        오류 뒤 같은 내용은 같은 요청 키로 재시도합니다. 새로고침·대상 변경·새
        등록 전에는 기존 계약/일정을 확인해 중복 등록을 피해주세요.
      </p>
      <TermsFields
        room={room}
        draft={draft}
        onChange={setDraft}
        disabled={pending}
        minStartDate={eligibility.minStart ?? undefined}
      />
      <ConfirmDialog
        id="successor-register-confirm"
        title={`${successorLabels[mode]} 후속 계약을 등록할까요?`}
        description={`${previous.guest?.name ?? "게스트 미확인"} / 이전 방 ${previous.operatingRoom?.name ?? "미확인"} → 대상 방 ${room.name}. 이전 계약 ${previous.id}에 새 계약을 연결합니다.`}
        triggerLabel={pending ? "등록 중..." : `${successorLabels[mode]} 등록`}
        confirmLabel="후속 계약 등록 확정"
        onConfirm={submit}
        disabled={disabled}
      >
        <div className="grid gap-3">
          <TermsSummary room={room} draft={draft} />
          <p className="font-semibold">이전 계약은 자동 종료하지 않습니다.</p>
        </div>
      </ConfirmDialog>
      {result.kind === "error" && (
        <ConfirmDialog
          id="successor-new-key"
          title="새 후속 계약 등록을 시작할까요?"
          description="이전 요청이 이미 처리됐을 수 있습니다. 게스트 계약 이력과 이전·대상 방 일정을 먼저 확인해 주세요. 입력과 요청 키가 초기화됩니다."
          triggerLabel="입력 초기화·새 요청"
          confirmLabel="기존 등록 확인 후 새 요청"
          onConfirm={onNew}
          disabled={pending}
        />
      )}
    </form>
  );
}
