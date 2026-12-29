"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { complete, saveMemo } from "./actions";
import { listPath, type KarrotDetail } from "./schema";

export function KarrotControls({ id, recipient, memo, version, completed, processing, children }:
  Pick<KarrotDetail, "id" | "memo" | "version" | "completed"> &
  { recipient: string | null; processing: boolean; children: ReactNode }) {
  const router = useRouter();
  const [draft, setDraft] = useState(memo);
  const [base, setBase] = useState(version);
  const [saved, save, saving] = useActionState(saveMemo.bind(null, id, base), INITIAL_ADMIN_ACTION_RESULT);
  const [result, finish, pending] = useActionState(complete.bind(null, id), INITIAL_ADMIN_ACTION_RESULT);
  const done = completed || result.kind === "success";
  useEffect(() => {
    if (!processing || saving || pending) return;
    const timer = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(timer);
  }, [processing, saving, pending, router]);

  return (
    <div className="grid min-w-0 max-w-4xl gap-5">
      <PageHeader
        title="당근 상담 상세"
        eyebrow={<Link className="admin-focus text-brand" href={listPath}>당근 상담 목록</Link>}
        actions={done || pending ? (
          <Button disabled loading={pending} variant="primary">{done ? "상담완료" : "처리 중"}</Button>
        ) : (
          <ConfirmDialog
            id="karrot-complete"
            triggerLabel="상담 완료"
            triggerVariant="primary"
            title="전화 상담을 완료할까요?"
            description={recipient
              ? `${recipient}에게 상담 완료 알림톡을 보냅니다. 전화 상담을 마쳤는지 확인해 주세요.`
              : "이름 또는 휴대전화 번호가 유효하지 않아 알림톡을 보낼 수 없습니다. 상담만 완료합니다."}
            confirmLabel={recipient ? "완료하고 알림톡 발송" : "상담만 완료"}
            disabled={saving}
            confirmDisabled={saving}
            onConfirm={() => startTransition(() => finish())}
          />
        )}
      />
      <ActionFeedback result={result} />
      {children}
      <form action={save} className="grid gap-3 rounded-panel border border-line bg-surface p-5">
        <label htmlFor="memo" className="font-semibold text-ink-strong">내부 상담 메모</label>
        <textarea id="memo" name="memo" rows={4} maxLength={2000}
          className="admin-focus rounded-control border border-line p-3 text-body"
          placeholder="고객에게 전송되지 않습니다."
          value={draft} readOnly={saving}
          onChange={(event) => {
            if (draft === memo) setBase(version);
            setDraft(event.target.value);
          }} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ActionFeedback result={saved.kind === "success" && draft.trim() !== memo ? INITIAL_ADMIN_ACTION_RESULT : saved} />
          <Button className="ml-auto" variant="secondary" size="small" type="submit" loading={saving}
            disabled={pending || draft.trim() === memo}>메모 저장</Button>
        </div>
      </form>
    </div>
  );
}
