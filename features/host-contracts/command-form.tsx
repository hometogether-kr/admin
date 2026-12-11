"use client";
import { useActionState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AdminActionResult } from "@/lib/actions/result";
import {
  updateHostContract,
  closeHostContract,
  retryHostContractPdf,
  queueHostContractNotice,
} from "./actions";
import type { HostContractDetail, ContractTemplate } from "./schemas";
import { commandRequestKey } from "./models";
const actions = {
  conditions: updateHostContract,
  close: closeHostContract,
  pdf: retryHostContractPdf,
  notice: queueHostContractNotice,
};
export function ContractCommandForm({
  contract: c,
  templates = [],
  kind,
  noticeLabel,
  noticeDisabled = false,
}: {
  contract: HostContractDetail;
  templates?: ContractTemplate[];
  kind: keyof typeof actions;
  noticeLabel?: string;
  noticeDisabled?: boolean;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const key = useRef<{ version: number; key: string } | null>(null);
  const [result, action, pending] = useActionState(
    async (previous: AdminActionResult, data: FormData) => {
      key.current = commandRequestKey(key.current, c.version, () =>
        crypto.randomUUID(),
      );
      data.set("requestKey", key.current.key);
      const next = await actions[kind](previous, data);
      if (next.kind === "success") {
        router.refresh();
      }
      if (next.kind === "error") router.refresh();
      return next;
    },
    { kind: "idle" },
  );
  const conditions = kind === "conditions";
  const title =
    kind === "notice"
      ? (noticeLabel ?? "알림톡 발송")
      : conditions
        ? "회사 조건 설정"
        : kind === "close"
          ? "계약 진행 종료"
          : "PDF 재처리";
  const description =
    kind === "notice"
      ? c.status === "completed"
        ? "홈투게더 채널로 PDF 사본 안내를 발송합니다. 이전 사본 안내 링크만 폐기되며 기존 계약 화면 접속은 유지됩니다. 발송 결과가 불명확하면 수신 여부를 먼저 확인해 주세요."
        : "등록된 집주인 휴대폰 번호로 홈투게더 채널 알림톡을 발송합니다. 새 링크를 발급하면 이전 링크는 사용할 수 없습니다. 발송 결과가 불명확한 경우 수신 여부를 먼저 확인해 주세요."
      : conditions
        ? "변경하면 이전 계약서와 진행 중인 서명 인증이 무효화됩니다. 최초 생성된 계약 기간은 유지됩니다."
        : kind === "close"
          ? "이 계약의 진행을 종료하고 기존 접근 링크와 인증을 폐기합니다."
          : "완료된 계약의 PDF 생성 작업을 다시 요청합니다. 이미 보관된 PDF는 덮어쓰지 않습니다.";
  const options = templates.map((t) => ({
    value: t.id,
    label: `버전 ${t.version} · ${t.sourceReference}`,
  }));
  return (
    <form
      key={c.version}
      action={action}
      ref={form}
      aria-label={title}
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
      onChange={() => {
        key.current = null;
      }}
    >
      <h2 className="text-section font-semibold text-ink-strong">{title}</h2>
      <p className="text-body text-ink-subtle">{description}</p>
      <input type="hidden" name="id" value={c.id} />
      <input type="hidden" name="expectedVersion" value={c.version} />
      {conditions ? (
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <Input
            id="edit-rent"
            name="monthlyRentKrw"
            label="월세 (원)"
            type="number"
            defaultValue={c.monthlyRentKrw}
            min={0}
            max={2147483647}
            step={1}
            required
          />
          <Input
            id="edit-deposit"
            name="depositKrw"
            label="보증금 (원)"
            type="number"
            defaultValue={c.depositKrw}
            min={0}
            max={2147483647}
            step={1}
            required
          />
          <div className="sm:col-span-2">
            <Select
              id="edit-template"
              name="templateVersionId"
              label="계약서 템플릿"
              defaultValue={
                templates.some((t) => t.id === c.templateVersionId)
                  ? (c.templateVersionId ?? "")
                  : ""
              }
              hint={
                c.templateVersionId &&
                !templates.some((t) => t.id === c.templateVersionId)
                  ? "현재 템플릿이 비활성 상태입니다. 사용할 활성 템플릿을 선택해 주세요."
                  : undefined
              }
              options={[
                { value: "", label: "템플릿을 명시적으로 선택해 주세요" },
                ...options,
              ]}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Textarea
              id="edit-terms"
              name="specialTerms"
              label="특약"
              maxLength={10000}
              defaultValue={c.specialTerms ?? ""}
            />
          </div>
        </fieldset>
      ) : null}
      <ActionFeedback result={result} />
      <div className="flex justify-end">
        <ConfirmDialog
          id={`host-${kind}-${c.id}`}
          title={`${title} 확인`}
          description={description}
          triggerLabel={title}
          confirmLabel={pending ? "처리 중" : title}
          disabled={
            pending || noticeDisabled || (conditions && options.length === 0)
          }
          confirmDisabled={
            pending || noticeDisabled || (conditions && options.length === 0)
          }
          triggerVariant={kind === "close" ? "destructive" : "primary"}
          onConfirm={() => form.current?.requestSubmit()}
        />
      </div>
    </form>
  );
}
