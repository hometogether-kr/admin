"use client";
import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { OfflineContractDetail } from "@/lib/api/operation-schemas";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Section, DataTable } from "@/features/operation/ui";
import {
  money,
  contractStates,
  label,
} from "@/features/operation/presentation";
import { ContractDetails } from "./detail-view";
import { amountFields, amountLabels, type AmountField } from "./models";
import {
  managementState,
  managementLabels,
  type ManagementAcceptance,
  type ManagementChange,
} from "./management-models";
import { changeContract } from "./management-actions";

type EditDraft = {
  startDate: string;
  plannedEndDate: string;
  selectedStart: boolean;
  selectedEnd: boolean;
  modes: Record<AmountField, "keep" | "custom" | "none">;
  amounts: Record<AmountField, string>;
};
function UpdateSummary({
  current,
  draft,
}: {
  readonly current: OfflineContractDetail;
  readonly draft: EditDraft;
}) {
  return (
    <div className="grid gap-2">
      <p>
        입주일: {draft.selectedStart ? draft.startDate : "유지"} / 예정 퇴실일:{" "}
        {draft.selectedEnd ? draft.plannedEndDate : "유지"}
      </p>
      {amountFields.map((f) => (
        <p key={f}>
          {amountLabels[f]}:{" "}
          {draft.modes[f] === "keep"
            ? `기존 계약값 유지 (${money(current[f])})`
            : draft.modes[f] === "none"
              ? "미입력 (null)"
              : `${draft.amounts[f] || "미입력"}원`}
        </p>
      ))}
    </div>
  );
}
export function ContractManagement({
  contract,
  today,
}: {
  readonly contract: OfflineContractDetail;
  readonly today: string;
}) {
  const router = useRouter();
  const [result, action, pending] = useActionState(
    changeContract.bind(null, contract.id),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [baseline] = useState(contract);
  const [observed, setObserved] = useState(contract);
  const [acceptance, setAcceptance] = useState<ManagementAcceptance>(null);
  const { current, needsAcknowledgment, allowed } = managementState(
    contract,
    baseline.version,
    result,
    acceptance,
    today,
    observed,
  );
  // Remember a higher action snapshot independently of subsequent error feedback.
  if (current.version > observed.version) setObserved(current);
  const [change, setChange] = useState<ManagementChange>(() => {
    const initial = managementState(
      contract,
      contract.version,
      { kind: "idle" },
      null,
      today,
    ).allowed;
    return (
      (Object.keys(managementLabels) as ManagementChange[]).find(
        (k) => initial[k],
      ) ?? "update"
    );
  });
  const [draft, setDraft] = useState<EditDraft>(() => ({
    startDate: contract.startDate,
    plannedEndDate: contract.plannedEndDate,
    selectedStart: false,
    selectedEnd: false,
    modes: {
      monthlyRentKrw: "keep",
      managementFeeKrw: "keep",
      exitFeeKrw: "keep",
      depositKrw: "keep",
    },
    amounts: Object.fromEntries(
      amountFields.map((f) => [
        f,
        contract[f] === null ? "" : String(contract[f]),
      ]),
    ) as Record<AmountField, string>,
  }));
  const [reason, setReason] = useState("");
  const [actualEndDate, setActualEndDate] = useState("");
  const [customEnd, setCustomEnd] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const selected =
    draft.selectedStart ||
    draft.selectedEnd ||
    amountFields.some((f) => draft.modes[f] !== "keep");
  const invalidPeriod =
    change === "update" &&
    (draft.selectedStart ? draft.startDate : current.startDate) >
      (draft.selectedEnd ? draft.plannedEndDate : current.plannedEndDate);
  const disabled =
    pending ||
    needsAcknowledgment ||
    !allowed[change] ||
    (change === "update" && (!selected || invalidPeriod)) ||
    (change === "earlyExit" && (!reason.trim() || !actualEndDate));
  function submit() {
    confirmed.current = true;
    form.current?.requestSubmit();
    confirmed.current = false;
  }
  const effect =
    change === "update"
      ? "기간을 늘리면 겹치는 미수락 온라인 요청이 자동 취소될 수 있습니다. 이전·후속 계약과의 기간 경계도 다시 검사합니다."
      : change === "cancel"
        ? "계약을 취소하면 확보 일정에서 제외됩니다. 후속 계약이 있으면 먼저 정리해야 합니다. 계약 기록은 삭제하지 않습니다."
        : change === "end"
          ? "정상 종료 시 실제 퇴실일과 거주 이력을 기록합니다. 방 확보 종료일은 예정 퇴실일을 유지합니다. 다른 진행·예정 계약이 없으면 고객 상태도 계약 종료로 바뀔 수 있습니다."
          : change === "earlyExit"
            ? "실제 퇴실일까지 방을 확보하고 다음 날부터 입주할 수 있습니다. 예정일 이후 퇴실로 기간이 늘어나면 겹침·후속 계약을 다시 검사하고 미수락 온라인 요청이 자동 취소될 수 있습니다. 거주 이력과 고객 상태도 갱신됩니다."
            : "겹침과 이전·후속 계약을 재검사한 뒤 이 계약을 방 일정에 넣습니다. 다른 이관 검토 보류가 남아 있으면 방 보류는 유지될 수 있습니다.";
  return (
    <div className="grid gap-6">
      <ContractDetails contract={current} />
      <Section title="계약 변경">
        <form
          ref={form}
          action={action}
          aria-busy={pending}
          onReset={(e) => e.preventDefault()}
          onSubmit={(e) => {
            if (disabled || !confirmed.current) e.preventDefault();
          }}
          className="grid gap-4 rounded-panel border border-line bg-surface p-5"
        >
          <ActionFeedback result={result} />
          <div className="flex flex-wrap items-center gap-3">
            <p>
              오늘(한국 시간): {today} · 현재 계약:{" "}
              {label(current.state, contractStates)} · 버전 {current.version}
            </p>
            <Button disabled={pending} onClick={() => router.refresh()}>
              최신 계약·기준일 조회
            </Button>
          </div>
          <p className="text-compact text-ink-subtle">
            입주 전 취소는 입주일 전 또는 검토 보류 계약에, 종료·중도 퇴실은
            검토 보류가 없는 진행 중 계약에 사용할 수 있습니다. 최종 상태와
            기간은 저장 시 서버가 다시 검사합니다.
          </p>
          {needsAcknowledgment && (
            <div className="grid gap-3 rounded-control border border-line p-4">
              <Alert variant="warning">
                다른 변경이 반영됐습니다. 입력은 유지했습니다. 최신 계약과
                선택한 변경을 비교한 뒤 확인해 주세요.
              </Alert>
              <p>
                상태: {label(baseline.state, contractStates)} →{" "}
                {label(current.state, contractStates)} / 검토 보류:{" "}
                {baseline.periodReviewHold ? "있음" : "없음"} →{" "}
                {current.periodReviewHold ? "있음" : "없음"}
              </p>
              <DataTable
                caption="계약 변경 전후 비교"
                columns={[
                  { key: "field", label: "항목" },
                  { key: "before", label: "편집 시작 값" },
                  { key: "current", label: "최신 값" },
                ]}
                rows={[
                  {
                    key: "start",
                    cells: ["입주일", baseline.startDate, current.startDate],
                  },
                  {
                    key: "planned",
                    cells: [
                      "예정 퇴실일",
                      baseline.plannedEndDate,
                      current.plannedEndDate,
                    ],
                  },
                  {
                    key: "actual",
                    cells: [
                      "실제 퇴실일",
                      baseline.actualEndDate ?? "미확인",
                      current.actualEndDate ?? "미확인",
                    ],
                  },
                  {
                    key: "hold",
                    cells: [
                      "확보 종료일",
                      baseline.holdEndDate,
                      current.holdEndDate,
                    ],
                  },
                  ...amountFields.map((f) => ({
                    key: f,
                    cells: [
                      amountLabels[f],
                      money(baseline[f]),
                      money(current[f]),
                    ],
                  })),
                ]}
              />
              <p>선택 작업: {managementLabels[change]}</p>
              {change === "update" ? (
                <UpdateSummary current={current} draft={draft} />
              ) : (
                <p>
                  입력한 실제 퇴실일:{" "}
                  {change === "end" && !customEnd
                    ? `예정 퇴실일 사용 (${current.plannedEndDate})`
                    : actualEndDate || "지정 없음"}{" "}
                  / 사유: {reason || "미입력"}
                </p>
              )}
              <Button
                disabled={pending}
                onClick={() =>
                  setAcceptance({ result, version: current.version })
                }
              >
                최신 계약·입력을 확인했습니다
              </Button>
            </div>
          )}
          <input type="hidden" name="expectedVersion" value={current.version} />
          <Select
            id="contract-management-change"
            label="변경할 작업"
            name="change"
            value={change}
            onChange={(e) => setChange(e.target.value as ManagementChange)}
            disabled={pending}
            options={(
              Object.entries(managementLabels) as [ManagementChange, string][]
            ).map(([value, label]) => ({
              value,
              label,
              disabled: !allowed[value],
            }))}
          />
          {!allowed[change] && (
            <Alert variant="warning">
              현재 상태·검토 보류·한국 날짜 기준에서는 선택한 작업을 할 수
              없습니다. 가능한 작업을 선택하거나 최신 계약을 조회해 주세요.
            </Alert>
          )}
          <Alert variant="warning">{effect}</Alert>
          {change === "update" && (
            <>
              <p>
                체크한 날짜와 변경 모드를 선택한 금액만 저장합니다. 나머지는
                최신 계약값을 유지합니다.
              </p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.selectedStart}
                  disabled={pending || !allowed.update}
                  onChange={(e) =>
                    setDraft({ ...draft, selectedStart: e.target.checked })
                  }
                />
                입주일 수정
              </label>
              <Input
                id="contract-edit-start"
                label="수정 입주일"
                name={draft.selectedStart ? "startDate" : undefined}
                type="date"
                value={draft.startDate}
                onChange={(e) =>
                  setDraft({ ...draft, startDate: e.target.value })
                }
                disabled={pending || !allowed.update || !draft.selectedStart}
                required={draft.selectedStart}
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.selectedEnd}
                  disabled={pending || !allowed.update}
                  onChange={(e) =>
                    setDraft({ ...draft, selectedEnd: e.target.checked })
                  }
                />
                예정 퇴실일 수정
              </label>
              <Input
                id="contract-edit-end"
                label="수정 예정 퇴실일 (마지막 날 포함)"
                name={draft.selectedEnd ? "plannedEndDate" : undefined}
                type="date"
                value={draft.plannedEndDate}
                onChange={(e) =>
                  setDraft({ ...draft, plannedEndDate: e.target.value })
                }
                disabled={pending || !allowed.update || !draft.selectedEnd}
                min={draft.selectedStart ? draft.startDate : current.startDate}
                required={draft.selectedEnd}
              />
              {invalidPeriod && (
                <Alert variant="error">
                  변경 후 예정 퇴실일은 입주일보다 빠를 수 없습니다.
                </Alert>
              )}
              {amountFields.map((f) => (
                <div key={f} className="grid gap-3 sm:grid-cols-2">
                  <Select
                    id={`edit-${f}-mode`}
                    label={`${amountLabels[f]} 변경 방식`}
                    name={`${f}Mode`}
                    value={draft.modes[f]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        modes: {
                          ...draft.modes,
                          [f]: e.target.value as "keep" | "custom" | "none",
                        },
                      })
                    }
                    disabled={pending || !allowed.update}
                    options={[
                      {
                        value: "keep",
                        label: `기존 계약값 유지 (${money(current[f])})`,
                      },
                      { value: "custom", label: "직접 입력" },
                      { value: "none", label: "미입력 (null)" },
                    ]}
                  />
                  {draft.modes[f] === "custom" ? (
                    <Input
                      id={`edit-${f}`}
                      name={f}
                      label={`수정 ${amountLabels[f]} (원)`}
                      value={draft.amounts[f]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          amounts: { ...draft.amounts, [f]: e.target.value },
                        })
                      }
                      required
                      inputMode="numeric"
                      pattern="[0-9]+"
                      maxLength={10}
                      disabled={pending || !allowed.update}
                      hint="0~1,000,000,000원 정수"
                    />
                  ) : (
                    <p className="self-center">
                      {draft.modes[f] === "none"
                        ? "금액을 미입력으로 변경합니다."
                        : "방 기본값으로 바꾸지 않고 기존 계약 금액을 유지합니다."}
                    </p>
                  )}
                </div>
              ))}
            </>
          )}
          {change === "end" && (
            <>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={customEnd}
                  onChange={(e) => setCustomEnd(e.target.checked)}
                  disabled={pending || !allowed.end}
                />
                실제 퇴실일 직접 지정
              </label>
              {customEnd ? (
                <Input
                  id="contract-normal-exit"
                  label="확인한 실제 퇴실일"
                  name="actualEndDate"
                  type="date"
                  value={actualEndDate}
                  onChange={(e) => setActualEndDate(e.target.value)}
                  min={current.plannedEndDate}
                  max={today}
                  required
                  disabled={pending || !allowed.end}
                />
              ) : (
                <p>
                  실제 퇴실일: 예정 퇴실일 {current.plannedEndDate} 사용. 확보
                  종료일도 {current.plannedEndDate}입니다.
                </p>
              )}
              <p>직접 지정 시 예정 퇴실일 이상·오늘 이하만 가능합니다.</p>
            </>
          )}
          {change === "earlyExit" && (
            <>
              <Input
                id="contract-early-exit"
                label="실제 퇴실일"
                name="actualEndDate"
                type="date"
                value={actualEndDate}
                onChange={(e) => setActualEndDate(e.target.value)}
                min={current.startDate}
                max={today}
                required
                disabled={pending || !allowed.earlyExit}
              />
              <p>
                입주일 이상·오늘 이하 날짜를 입력합니다. 예정일 이후도 가능하며
                해당 날짜까지 방을 확보합니다.
              </p>
            </>
          )}
          {change !== "update" && change !== "release" && (
            <Textarea
              id="contract-management-reason"
              label={
                change === "earlyExit" ? "중도 퇴실 사유" : "처리 사유 (선택)"
              }
              name="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              required={change === "earlyExit"}
              disabled={pending || !allowed[change]}
              hint="최대 500자"
            />
          )}
          <ConfirmDialog
            id="contract-management-confirm"
            title={`${managementLabels[change]} 처리할까요?`}
            description={`${current.guest?.name ?? "게스트 미확인"} / ${current.operatingRoom?.name ?? "방 미확인"} / 버전 ${current.version}. 선택한 작업과 영향을 확인해 주세요.`}
            triggerLabel={
              pending ? "처리 중..." : `${managementLabels[change]} 진행`
            }
            confirmLabel="변경 확정"
            tone={
              change === "cancel" || change === "earlyExit"
                ? "destructive"
                : "default"
            }
            onConfirm={submit}
            disabled={disabled}
          >
            <div className="grid gap-3">
              {change === "update" ? (
                <UpdateSummary current={current} draft={draft} />
              ) : (
                <>
                  <p>
                    현재 계약 기간: {current.startDate} ~{" "}
                    {current.plannedEndDate} / 확보 종료일:{" "}
                    {current.holdEndDate}
                  </p>
                  {(change === "end" || change === "earlyExit") && (
                    <p>
                      처리할 실제 퇴실일:{" "}
                      {change === "end" && !customEnd
                        ? current.plannedEndDate
                        : actualEndDate || "미입력"}{" "}
                      / 변경 후 확보 종료일:{" "}
                      {change === "end"
                        ? current.plannedEndDate
                        : actualEndDate || "미입력"}
                    </p>
                  )}
                  {change !== "release" && (
                    <p className="whitespace-pre-wrap admin-break-anywhere">
                      사유: {reason || "미입력"}
                    </p>
                  )}
                </>
              )}
              <p>{effect}</p>
            </div>
          </ConfirmDialog>
        </form>
      </Section>
    </div>
  );
}
