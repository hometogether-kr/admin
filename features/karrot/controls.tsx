"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Button } from "@/components/ui/button";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { complete, saveMemo } from "./actions";
import type { KarrotDetail } from "./schema";

export function KarrotControls({ id, name, phone, memo, version, completed, processing }:
  Pick<KarrotDetail, "id" | "name" | "phone" | "memo" | "version" | "completed"> & { processing: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState(memo);
  const [base, setBase] = useState(version);
  const [saved, save, saving] = useActionState(saveMemo.bind(null, id, base), INITIAL_ADMIN_ACTION_RESULT);
  const [result, finish, pending] = useActionState(complete.bind(null, id), INITIAL_ADMIN_ACTION_RESULT);
  const done = completed || result.kind === "success";
  useEffect(() => {
    if (!processing || saving || pending || draft !== memo) return;
    const timer = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(timer);
  }, [processing, saving, pending, router, draft, memo]);

  return (
    <div className="grid gap-5">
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
      <form action={finish} className="flex flex-wrap items-center justify-end gap-4"
        onSubmit={(event) => {
          if (done || pending || !window.confirm((name || "이름 미입력") + " (" + (phone || "연락처 없음") + ") 고객의 상담을 완료할까요?\n발송이 활성화된 유효한 번호에만 완료 알림톡이 발송됩니다.")) event.preventDefault();
        }}>
        <ActionFeedback result={result} />
        <Button variant="primary" type="submit" loading={pending} disabled={saving || done}>
          {done ? "상담완료" : "상담 완료"}
        </Button>
      </form>
    </div>
  );
}
