"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import type { StudentApplicationDetail } from "@/lib/api/operation-schemas";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Section, DataTable, linkClass } from "@/features/operation/ui";
import { customerHref, CUSTOMER_PATH } from "@/features/operation/query-state";
import { changeApplication } from "./actions";
import { ApplicationDetails } from "./detail-view";
import {
  applicationChangeState,
  metadataFields,
  metadataLabels,
  processingLabels,
  applicationLinkLabels,
  type ApplicationAcceptance,
  type MetadataField,
} from "./models";
export function ApplicationEditor({
  application,
}: {
  readonly application: StudentApplicationDetail;
}) {
  const [result, action, pending] = useActionState(
    changeApplication.bind(null, application.id),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [baseline] = useState(application);
  const [change, setChange] = useState("metadata");
  const [draft, setDraft] = useState(
    () =>
      Object.fromEntries(
        metadataFields.map((f) => [f, application[f] ?? ""]),
      ) as Record<MetadataField, string>,
  );
  const [selected, setSelected] = useState<
    Partial<Record<MetadataField, boolean>>
  >({});
  const [candidate, setCandidate] = useState("");
  const [manual, setManual] = useState("");
  const [identityChecked, setIdentityChecked] = useState(false);
  const [reason, setReason] = useState("");
  const [acceptance, setAcceptance] = useState<ApplicationAcceptance>(null);
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const { current, needsAcknowledgment, canDecide, canWrite } =
    applicationChangeState(application, baseline.version, result, acceptance);
  const customerId = candidate === "manual" ? manual.trim() : candidate;
  const candidateCustomer = current.candidates.find(
    (c) => c.id === customerId && c.type === "guest",
  );
  const disabled =
    pending ||
    needsAcknowledgment ||
    !canWrite ||
    (change === "metadata"
      ? !metadataFields.some((f) => selected[f])
      : !canDecide) ||
    (change === "link" && (!identityChecked || !customerId)) ||
    (change === "close" && !reason.trim());
  function submitConfirmed() {
    confirmed.current = true;
    form.current?.requestSubmit();
    confirmed.current = false;
  }
  return (
    <div className="grid gap-6">
      <ApplicationDetails application={current} />
      <Section title="신청 정보 변경">
        <form
          action={action}
          // React action completion resets native selects/checkboxes too.
          // Keep the controlled draft and the submitted DOM values aligned.
          onReset={(event) => event.preventDefault()}
          ref={form}
          aria-busy={pending}
          className="grid gap-4 rounded-panel border border-line bg-surface p-5"
          onSubmit={(event) => {
            if (disabled || (change !== "metadata" && !confirmed.current))
              event.preventDefault();
          }}
        >
          <ActionFeedback result={result} />
          <p>
            현재 상태: {processingLabels[current.processingStatus]} ·{" "}
            {applicationLinkLabels[current.linkStatus]} · 버전 {current.version}
          </p>
          {needsAcknowledgment && (
            <Alert variant="warning">
              다른 변경이 반영됐습니다. 입력은 유지했습니다. 최신 상태와 입력을
              비교한 뒤 확인해 주세요.
            </Alert>
          )}
          {needsAcknowledgment && (
            <div className="grid gap-3">
              <p>
                편집 시작: {processingLabels[baseline.processingStatus]} / 최신:{" "}
                {processingLabels[current.processingStatus]}
              </p>
              <p>
                연결 고객: {baseline.customer?.name ?? "없음"} →{" "}
                {current.customer?.name ?? "없음"} · 최신 이탈 사유:{" "}
                {current.closedReason ?? "없음"}
              </p>
              <DataTable
                caption="정정값과 최신 값 비교"
                columns={[
                  { key: "field", label: "항목" },
                  { key: "before", label: "편집 시작 값" },
                  { key: "latest", label: "최신 값" },
                  { key: "draft", label: "내 입력" },
                ]}
                rows={metadataFields.map((f) => ({
                  key: f,
                  cells: [
                    metadataLabels[f],
                    baseline[f] ?? "미입력",
                    current[f] ?? "미입력",
                    selected[f] ? draft[f] || "삭제 (null)" : "저장하지 않음",
                  ],
                }))}
              />
              {change === "link" && (
                <p>연결할 고객 ID: {customerId || "미선택"}</p>
              )}
              {change === "close" && (
                <p className="whitespace-pre-wrap">
                  입력한 이탈 사유: {reason || "미입력"}
                </p>
              )}
              <Button
                disabled={pending}
                onClick={() =>
                  setAcceptance({ result, version: current.version })
                }
              >
                최신 상태를 확인했습니다
              </Button>
            </div>
          )}
          {!canWrite && (
            <Alert variant="warning">
              현재 버전에서는 변경할 수 없습니다. 관리자에게 문의해 주세요.
            </Alert>
          )}
          {!canDecide && (
            <p>
              계약 확정·이탈 상태에서는 고객 연결과 이탈 처리를 할 수 없습니다.
              메타정보 정정은 가능합니다.
            </p>
          )}
          <input type="hidden" name="expectedVersion" value={current.version} />
          <Select
            id="application-change"
            label="변경할 작업"
            name="change"
            value={change}
            disabled={pending}
            onChange={(e) => {
              setChange(e.target.value);
              setIdentityChecked(false);
            }}
            options={[
              { value: "metadata", label: "메타정보 정정" },
              {
                value: "link",
                label: "게스트 고객 연결",
                disabled: !canDecide,
              },
              { value: "close", label: "이탈 처리", disabled: !canDecide },
            ]}
          />
          {change === "metadata" && (
            <>
              <p className="text-compact text-ink-subtle">
                정정할 항목을 체크해 주세요. 체크한 항목만 저장하며, 공란이면
                삭제합니다. 저장한 항목은 신청이 재접수되어도 유지됩니다.
              </p>
              {metadataFields.map((field) => (
                <div className="grid gap-2" key={field}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(selected[field])}
                      disabled={pending}
                      onChange={(e) =>
                        setSelected({ ...selected, [field]: e.target.checked })
                      }
                    />
                    {metadataLabels[field]} 정정
                  </label>
                  <Input
                    id={`application-${field}`}
                    label={metadataLabels[field]}
                    name={selected[field] ? field : undefined}
                    value={draft[field]}
                    disabled={pending || !selected[field]}
                    onChange={(e) =>
                      setDraft({ ...draft, [field]: e.target.value })
                    }
                    maxLength={
                      field === "guardianPhone"
                        ? 40
                        : field === "guardianRelation"
                          ? 50
                          : 200
                    }
                    hint={
                      field === "guardianPhone"
                        ? "숫자 7~15자리, 국제번호 + 허용. 공란은 삭제합니다."
                        : undefined
                    }
                  />
                </div>
              ))}
              <Button type="submit" variant="primary" disabled={disabled}>
                {pending ? "저장 중..." : "정정값 저장"}
              </Button>
            </>
          )}
          {change === "link" && (
            <>
              <p>
                신청자 {current.applicantName} · {current.phone}와 연결할
                게스트의 신원을 확인해 주세요. 기존 연결 고객이 있다면 선택한
                고객으로 바뀝니다.
              </p>
              <Select
                id="application-customer-candidate"
                label="같은 연락처의 게스트 후보"
                value={candidate}
                disabled={pending || !canDecide}
                onChange={(e) => {
                  setCandidate(e.target.value);
                  setIdentityChecked(false);
                }}
                options={[
                  { value: "", label: "고객을 선택해 주세요" },
                  ...current.candidates
                    .filter((c) => c.type === "guest")
                    .map((c) => ({
                      value: c.id,
                      label: `${c.name} · ${c.phone}`,
                    })),
                  { value: "manual", label: "게스트 고객 ID 직접 입력" },
                ]}
              />
              {current.candidates.length === 0 && (
                <p>
                  같은 연락처의 후보가 없습니다. 운영 고객 목록에서 확인해
                  주세요.
                </p>
              )}
              {candidate === "manual" && (
                <Input
                  id="application-manual-customer"
                  label="게스트 고객 ID"
                  value={manual}
                  onChange={(e) => {
                    setManual(e.target.value);
                    setIdentityChecked(false);
                  }}
                  disabled={pending || !canDecide}
                  required
                  hint="운영 고객 상세 주소의 UUID를 복사해 주세요. 게스트 여부는 저장할 때 다시 확인합니다."
                />
              )}
              <Link
                className={linkClass}
                href={`${CUSTOMER_PATH}?type=guest`}
                target="_blank"
                rel="noopener noreferrer"
              >
                게스트 고객 검색 (새 창)
              </Link>
              {candidateCustomer && (
                <p>
                  선택한 고객:{" "}
                  <Link
                    className={linkClass}
                    href={customerHref(candidateCustomer.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {candidateCustomer.name} · {candidateCustomer.phone}
                  </Link>
                </p>
              )}
              <input type="hidden" name="customerId" value={customerId} />
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={identityChecked}
                  disabled={pending || !canDecide}
                  onChange={(e) => setIdentityChecked(e.target.checked)}
                />
                <span>신청자와 연결할 게스트 고객의 신원을 확인했습니다.</span>
              </label>
              <ConfirmDialog
                id="application-link-confirm"
                title="게스트 고객을 연결할까요?"
                description={`현재 고객: ${current.customer?.name ?? "없음"}. 선택한 고객: ${candidateCustomer?.name ?? customerId}. 신청의 고객 연결을 변경합니다.`}
                triggerLabel={pending ? "연결 중..." : "고객 연결"}
                confirmLabel="고객 연결 확정"
                onConfirm={submitConfirmed}
                disabled={disabled}
              />
            </>
          )}
          {change === "close" && (
            <>
              <Alert variant="warning">
                다른 접수 신청이나 거주 중·예정 계약이 없으면 연결 고객도 이탈로
                변경될 수 있습니다. 이 화면에서는 이탈을 되돌릴 수 없습니다.
              </Alert>
              <Textarea
                id="application-close-reason"
                label="이탈 사유"
                name="reason"
                required
                maxLength={2000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={pending || !canDecide}
              />
              <ConfirmDialog
                id="application-close-confirm"
                title="입주신청을 이탈 처리할까요?"
                description={`${current.applicantName}의 신청을 이탈 처리합니다. 사유와 연결 고객을 확인해 주세요.`}
                triggerLabel={pending ? "처리 중..." : "이탈 처리"}
                confirmLabel="이탈 처리 확정"
                tone="destructive"
                onConfirm={submitConfirmed}
                disabled={disabled}
              >
                <p className="whitespace-pre-wrap admin-break-anywhere">
                  {reason}
                </p>
              </ConfirmDialog>
            </>
          )}
        </form>
      </Section>
    </div>
  );
}
