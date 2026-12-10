"use client";
import { useActionState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { createHostContract } from "./actions";
import type { AdminDataActionResult } from "@/lib/actions/result";
export function CreateContractForm() {
  const key = useRef<string | null>(null);
  const router = useRouter();
  const [result, action, pending] = useActionState(
    async (previous: AdminDataActionResult<{ id: string }>, data: FormData) => {
      key.current ??= crypto.randomUUID();
      return createHostContract(key.current, previous, data);
    },
    { kind: "idle" },
  );
  useEffect(() => {
    if (result.kind === "success")
      router.push(`/host-contracts/${result.data.id}`);
  }, [result, router]);
  return (
    <form
      action={action}
      aria-label="집주인 계약 초안 생성"
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
    >
      <h2 className="text-section font-semibold text-ink-strong">
        새 계약 초안
      </h2>
      <p className="text-body text-ink-subtle">
        연락처와 회사 조건을 입력합니다. 생성 후 상세에서 계약서 템플릿을 지정해
        주세요.
      </p>
      <fieldset
        disabled={pending || result.kind === "success"}
        className="grid gap-4 sm:grid-cols-3"
      >
        <Input
          id="create-phone"
          name="registeredPhone"
          label="집주인 휴대폰 번호"
          type="tel"
          inputMode="tel"
          placeholder="010-0000-0000"
          required
          autoComplete="off"
          onChange={() => {
            key.current = null;
          }}
        />
        <Input
          id="create-rent"
          name="monthlyRentKrw"
          label="월세 (원)"
          type="number"
          min={0}
          max={2147483647}
          step={1}
          required
          onChange={() => {
            key.current = null;
          }}
        />
        <Input
          id="create-deposit"
          name="depositKrw"
          label="보증금 (원)"
          type="number"
          min={0}
          max={2147483647}
          step={1}
          required
          onChange={() => {
            key.current = null;
          }}
        />
        <div className="sm:col-span-3">
          <Textarea
            id="create-terms"
            name="specialTerms"
            label="특약"
            maxLength={10000}
            hint="선택 사항 · 최대 10,000자"
            onChange={() => {
              key.current = null;
            }}
          />
        </div>
      </fieldset>
      <ActionFeedback result={result} />
      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          loading={pending}
          disabled={result.kind === "success"}
        >
          초안 만들기
        </Button>
      </div>
    </form>
  );
}
