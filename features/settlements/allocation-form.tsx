"use client";

import { useActionState, useState } from "react";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatKrw } from "@/features/payments/format";
import { INITIAL_ADMIN_ACTION_RESULT, type AdminDataActionResult } from "@/lib/actions/result";
import { allocationLimit, roundStatus, type AllocationResult, type SettlementRound, type SettlementTransaction } from "./models";

type AllocationState = AdminDataActionResult<AllocationResult>;

export function AllocationForm({
  transaction,
  rounds,
  allocateAction,
}: {
  transaction: SettlementTransaction;
  rounds: readonly SettlementRound[];
  allocateAction: (previous: AllocationState, form: FormData) => Promise<AllocationState>;
}) {
  const [result, action, pending] = useActionState(allocateAction, INITIAL_ADMIN_ACTION_RESULT);
  const [selection, setSelection] = useState<{ id: string; roundVersion: number; transactionVersion: number } | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [acknowledgedId, setAcknowledgedId] = useState("");
  const selected = rounds.find((round) => round.roundId === selection?.id);
  const stale = selection !== null && (
    selected?.version !== selection.roundVersion ||
    transaction.version !== selection.transactionVersion
  );
  const limit = selected ? allocationLimit(transaction, selected) : 0;
  const eligible = rounds.some((round) => allocationLimit(transaction, round) > 0);
  const amountKrw = /^[1-9][0-9]*$/u.test(amount) ? Number(amount) : 0;
  const hasValidAmount = amountKrw > 0 && amountKrw <= limit;
  const waitingForRefresh = result.kind === "success" && transaction.version < result.data.transaction.version;
  function resetDraft() {
    setSelection(null);
    setAmount("");
    setReason("");
  }

  if (result.kind === "success" && result.data.audit.id !== acknowledgedId) {
    return (
      <div className="grid gap-3 rounded-panel border border-line bg-surface p-4 sm:p-5">
        <ActionFeedback result={result} />
        <p className="text-body text-ink-strong">
          {result.data.round.roundNumber}회차 {roundStatus(result.data.round)} · {formatKrw(result.data.amountKrw)} 반영
        </p>
        {transaction.unallocatedKrw > 0 && !waitingForRefresh && eligible && (
          <div>
            <Button onClick={() => {
              resetDraft();
              setAcknowledgedId(result.data.audit.id);
            }}>
              남은 입금 배분
            </Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      onSubmit={(event) => {
        if (pending || waitingForRefresh || stale || !hasValidAmount || !reason.trim()) event.preventDefault();
      }}
      aria-busy={pending}
      className="grid gap-4 rounded-panel border border-line bg-surface p-4 sm:p-5"
    >
      {result.kind === "error" && <ActionFeedback result={result} />}
      {stale && (
        <Alert variant="warning">
          <p>거래나 회차가 갱신됐습니다. 최신 상태를 확인하고 배분 내용을 다시 입력해 주세요.</p>
          <Button className="mt-2" size="small" onClick={resetDraft}>배분 다시 입력</Button>
        </Alert>
      )}
      {!eligible && <p className="text-body text-ink-subtle">이 페이지에 배분 가능한 회차가 없습니다.</p>}
      <Select
        id="settlement-round"
        label="납부 회차"
        name="roundId"
        required
        disabled={pending || waitingForRefresh || stale || !eligible}
        value={selection?.id ?? ""}
        onChange={(event) => {
          const next = rounds.find((round) => round.roundId === event.currentTarget.value);
          setSelection(next ? { id: next.roundId, roundVersion: next.version, transactionVersion: transaction.version } : null);
          setAmount("");
        }}
        options={[
          { label: "회차를 선택해 주세요", value: "" },
          ...rounds.map((round) => ({
            value: round.roundId,
            disabled: allocationLimit(transaction, round) === 0,
            label: `${round.roundNumber}회차 · ${round.dueDate} · ${roundStatus(round)} · ${round.remainingKrw === null ? "잔액 미확정" : formatKrw(round.remainingKrw)}`,
          })),
        ]}
      />
      <Input
        id="settlement-amount"
        label="배분 금액 (원)"
        name="amountKrw"
        type="text"
        inputMode="numeric"
        pattern="[1-9][0-9]*"
        maxLength={16}
        required
        disabled={pending || waitingForRefresh || stale || limit === 0}
        value={amount}
        onChange={(event) => setAmount(event.currentTarget.value)}
        hint={limit > 0 ? `최대 ${formatKrw(limit)}` : undefined}
        error={amount !== "" && !hasValidAmount ? "배분 가능한 정수 금액을 입력해 주세요." : undefined}
      />
      <Textarea
        id="settlement-reason"
        label="처리 사유"
        name="reason"
        maxLength={500}
        rows={3}
        required
        disabled={pending || waitingForRefresh || stale || limit === 0}
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
      />
      <div>
        <Button type="submit" variant="primary" loading={pending} disabled={waitingForRefresh || stale || !hasValidAmount || !reason.trim()}>
          회차에 반영
        </Button>
      </div>
    </form>
  );
}
