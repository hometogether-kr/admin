"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { registerCustomer } from "./actions";
import { customerHref, CUSTOMER_PATH } from "./query-state";
import { linkClass } from "./ui";
export function CustomerForm({ requestKey }: { readonly requestKey: string }) {
  const [key, setKey] = useState(requestKey);
  return (
    <CustomerFields
      key={key}
      requestKey={key}
      onNew={() => setKey(crypto.randomUUID())}
    />
  );
}
function CustomerFields({
  requestKey,
  onNew,
}: {
  readonly requestKey: string;
  readonly onNew: () => void;
}) {
  const [result, action, pending] = useActionState(
    registerCustomer.bind(null, requestKey),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [draft, setDraft] = useState({
    type: "guest",
    name: "",
    phone: "",
    gender: "",
    address: "",
  });
  const field = (key: keyof typeof draft, value: string) =>
    setDraft((s) => ({ ...s, [key]: value }));
  if (result.kind === "success")
    return (
      <div className="grid gap-4">
        <ActionFeedback result={result} />
        <Link
          className={linkClass}
          href={customerHref(result.data.customer.id)}
        >
          등록한 고객 상세 보기
        </Link>
        {result.data.duplicateCandidates.length > 0 && (
          <div className="rounded-panel border border-line p-4">
            <h2 className="font-semibold">
              같은 연락처의 기존 고객이 있습니다
            </h2>
            <p>자동으로 병합하지 않습니다. 아래 고객 정보를 확인해 주세요.</p>
            <ul>
              {result.data.duplicateCandidates.map((c) => (
                <li key={c.id}>
                  <Link className={linkClass} href={customerHref(c.id)}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Button onClick={onNew}>새 고객 등록</Button>
      </div>
    );
  return (
    <form
      action={action}
      aria-busy={pending}
      className="grid max-w-3xl gap-4 rounded-panel border border-line bg-surface p-5"
    >
      <Select
        id="customer-type"
        label="고객 유형"
        name="type"
        value={draft.type}
        onChange={(e) => {
          const type = e.target.value;
          setDraft((s) => ({
            ...s,
            type,
            ...(type === "guest"
              ? { address: "", gender: s.gender === "couple" ? "" : s.gender }
              : {}),
          }));
        }}
        options={[
          { value: "guest", label: "게스트" },
          { value: "host", label: "호스트" },
        ]}
        disabled={pending}
      />
      <Input
        id="customer-name"
        label="이름"
        name="name"
        value={draft.name}
        onChange={(e) => field("name", e.target.value)}
        maxLength={100}
        required
        disabled={pending}
      />
      <Input
        id="customer-phone"
        label="연락처"
        name="phone"
        type="tel"
        value={draft.phone}
        onChange={(e) => field("phone", e.target.value)}
        maxLength={32}
        required
        disabled={pending}
      />
      <Select
        id="customer-gender"
        label="성별"
        name="gender"
        value={draft.gender}
        onChange={(e) => field("gender", e.target.value)}
        disabled={pending}
        options={[
          { value: "", label: "미확인" },
          { value: "female", label: "여성" },
          { value: "male", label: "남성" },
          ...(draft.type === "host"
            ? [{ value: "couple", label: "부부·커플" }]
            : []),
        ]}
      />
      {draft.type === "host" ? (
        <Input
          id="customer-address"
          label="호스트 주소"
          name="address"
          value={draft.address}
          onChange={(e) => field("address", e.target.value)}
          maxLength={500}
          hint="주소는 방 등록 시에도 입력할 수 있습니다."
          disabled={pending}
        />
      ) : (
        <input type="hidden" name="address" value="" />
      )}
      <ActionFeedback result={result} />
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "등록 중..." : "고객 등록"}
      </Button>
      {result.kind === "error" && (
        <>
          <Link className={linkClass} href={CUSTOMER_PATH}>
            목록에서 등록 여부 확인
          </Link>
          <ConfirmDialog
            id="new-customer-attempt"
            title="새 등록을 시작할까요?"
            description="이전 요청이 이미 처리됐을 수 있습니다. 목록에서 등록 여부를 확인한 경우에만 새 등록을 시작해 주세요. 작성 내용이 초기화됩니다."
            triggerLabel="입력 초기화 후 새 등록"
            confirmLabel="새 등록 시작"
            onConfirm={onNew}
          />
        </>
      )}
    </form>
  );
}
