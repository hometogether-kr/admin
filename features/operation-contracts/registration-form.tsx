"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import type { OperationSchedule } from "@/features/operation/schemas";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { linkClass } from "@/features/operation/ui";
import { money } from "@/features/operation/presentation";
import { registerContract } from "./actions";
import { contractHref, CONTRACT_NEW } from "./models";
import { emptyTerms } from "./terms";
import { TermsFields, TermsSummary } from "./terms-fields";
export function ContractRegistration({
  guest,
  schedule,
  initialKey,
}: {
  readonly guest: { id: string; name: string; phone: string };
  readonly schedule: OperationSchedule;
  readonly initialKey: string;
}) {
  const [key, setKey] = useState(initialKey);
  return (
    <RegistrationForm
      key={key}
      requestKey={key}
      onNew={() => setKey(crypto.randomUUID())}
      guest={guest}
      schedule={schedule}
    />
  );
}
function RegistrationForm({
  guest,
  schedule,
  requestKey,
  onNew,
}: {
  readonly guest: { id: string; name: string; phone: string };
  readonly schedule: OperationSchedule;
  readonly requestKey: string;
  readonly onNew: () => void;
}) {
  const room = schedule.operatingRoom!;
  const [result, action, pending] = useActionState(
    registerContract.bind(null, guest.id, room.id, requestKey),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [draft, setDraft] = useState(emptyTerms);
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const disabled =
    pending ||
    room.scheduleHold.active ||
    schedule.moveInAvailability.state === "unknown";
  function submit() {
    confirmed.current = true;
    form.current?.requestSubmit();
    confirmed.current = false;
  }
  if (result.kind === "success")
    return (
      <div className="grid gap-4 rounded-panel border border-line bg-surface p-5">
        <ActionFeedback result={result} />
        <p>계약 ID: {result.data.id}</p>
        <p>
          {result.data.guest?.name ?? "게스트"} ·{" "}
          {result.data.operatingRoom?.name ?? "운영 방"} ·{" "}
          {result.data.startDate} ~ {result.data.plannedEndDate}
        </p>
        <p>
          등록된 금액: 월세 {money(result.data.monthlyRentKrw)} / 관리비{" "}
          {money(result.data.managementFeeKrw)} / 퇴실비{" "}
          {money(result.data.exitFeeKrw)} / 보증금{" "}
          {money(result.data.depositKrw)}
        </p>
        <Link className={linkClass} href={contractHref(result.data.id)}>
          등록된 계약 상세 확인
        </Link>
        <Button onClick={onNew}>같은 게스트·방에 새 계약 등록</Button>
        <Link className={linkClass} href={CONTRACT_NEW}>
          다른 게스트·방 선택
        </Link>
      </div>
    );
  return (
    <form
      action={action}
      ref={form}
      onReset={(e) => e.preventDefault()}
      onSubmit={(e) => {
        if (disabled || !confirmed.current) e.preventDefault();
      }}
      aria-busy={pending}
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
    >
      <ActionFeedback result={result} />
      <p>
        게스트: {guest.name} · {guest.phone}
      </p>
      <p>
        운영 방: {room.name} · 호스트: {room.host.name}
      </p>
      <Alert variant="warning">
        계약을 등록하면 방 일정이 확보되고 겹치는 미수락 온라인 요청이 자동
        취소될 수 있습니다.
      </Alert>
      <p className="text-compact text-ink-subtle">
        오류 뒤 같은 내용으로 재시도하면 같은 요청 키를 사용합니다.
        새로고침·대상 변경·새 등록 전에는 기존 계약과 방 일정을 확인해 중복
        등록을 피해주세요.
      </p>
      {disabled && !pending && (
        <Alert variant="warning">
          선택한 방의 일정이 확인 중이거나 보류 상태여서 등록할 수 없습니다.
        </Alert>
      )}
      <TermsFields
        room={room}
        draft={draft}
        onChange={setDraft}
        disabled={pending}
      />
      <ConfirmDialog
        id="contract-create-confirm"
        title="오프라인 계약을 등록할까요?"
        description={`${guest.name} (${guest.phone}) / ${room.name} / 호스트 ${room.host.name}. 계약 조건과 온라인 요청 자동 취소 영향을 확인해 주세요.`}
        triggerLabel={pending ? "등록 중..." : "계약 등록"}
        confirmLabel="계약 등록 확정"
        onConfirm={submit}
        disabled={disabled}
      >
        <TermsSummary room={room} draft={draft} />
      </ConfirmDialog>
      {result.kind === "error" && (
        <ConfirmDialog
          id="contract-new-request"
          title="새 등록 요청을 시작할까요?"
          description="이전 요청이 이미 처리됐을 수 있습니다. 고객 계약 이력과 방 일정을 확인한 후에만 새 등록을 시작해 주세요. 입력이 초기화됩니다."
          triggerLabel="입력 초기화·새 등록"
          confirmLabel="기존 등록 확인 후 새로 시작"
          onConfirm={onNew}
          disabled={pending}
        />
      )}
    </form>
  );
}
