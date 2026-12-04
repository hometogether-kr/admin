"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import { registerRoom } from "./actions";
import { customerHref, roomHref, ROOM_PATH } from "./query-state";
import { money } from "./presentation";
import { linkClass } from "./ui";
export function RoomForm({
  requestKey,
  host,
}: {
  readonly requestKey: string;
  readonly host: { id: string; name: string; address: string | null };
}) {
  const [key, setKey] = useState(requestKey);
  return (
    <RoomFields
      key={key}
      requestKey={key}
      host={host}
      onNew={() => setKey(crypto.randomUUID())}
    />
  );
}
function RoomFields({
  requestKey,
  host,
  onNew,
}: {
  readonly requestKey: string;
  readonly host: { id: string; name: string; address: string | null };
  readonly onNew: () => void;
}) {
  const [result, action, pending] = useActionState(
    registerRoom.bind(null, host.id, requestKey),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [draft, setDraft] = useState({
    name: "",
    monthlyRentKrw: "",
    managementFeeKrw: "",
    exitFeeKrw: "",
    depositKrw: "",
    depositAuto: "true",
    hostAddress: "",
  });
  const field = (key: keyof typeof draft, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));
  if (result.kind === "success")
    return (
      <div className="grid gap-4">
        <ActionFeedback result={result} />
        <Link className={linkClass} href={roomHref(result.data.id)}>
          등록한 방·일정 상세 보기
        </Link>
        <Button onClick={onNew}>이 호스트의 다른 방 등록</Button>
      </div>
    );
  return (
    <form
      action={action}
      aria-busy={pending}
      className="grid max-w-3xl gap-4 rounded-panel border border-line bg-surface p-5"
    >
      <p>
        호스트:{" "}
        <Link className={linkClass} href={customerHref(host.id)}>
          {host.name}
        </Link>
      </p>
      <p className="text-compact text-ink-subtle">
        호스트를 변경하려면 방 등록을 새로 시작해 주세요.
      </p>
      <Input
        id="room-name"
        name="name"
        label="방 이름"
        value={draft.name}
        onChange={(e) => field("name", e.target.value)}
        maxLength={100}
        required
        disabled={pending}
      />
      {(
        [
          ["monthlyRentKrw", "월세"],
          ["managementFeeKrw", "관리비"],
          ["exitFeeKrw", "퇴실비"],
        ] as const
      ).map(([key, label]) => (
        <Input
          key={key}
          id={`room-${key}`}
          name={key}
          label={`${label} (원)`}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={10}
          value={draft[key]}
          onChange={(e) => field(key, e.target.value)}
          hint="미입력과 0원을 구분합니다. 최대 10억 원."
          disabled={pending}
        />
      ))}
      <Select
        id="room-deposit-auto"
        label="보증금 계산"
        name="depositAuto"
        value={draft.depositAuto}
        onChange={(e) => field("depositAuto", e.target.value)}
        options={[
          { value: "true", label: "월세의 2배 자동 계산" },
          { value: "false", label: "직접 입력" },
        ]}
        disabled={pending}
      />
      {draft.depositAuto === "true" ? (
        <>
          <input type="hidden" name="depositKrw" value="" />
          <p>
            자동 보증금:{" "}
            {draft.monthlyRentKrw && /^\d+$/.test(draft.monthlyRentKrw)
              ? money(Number(draft.monthlyRentKrw) * 2)
              : "월세 입력 후 계산"}
          </p>
        </>
      ) : (
        <Input
          id="room-deposit"
          name="depositKrw"
          label="보증금 (원)"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={10}
          value={draft.depositKrw}
          onChange={(e) => field("depositKrw", e.target.value)}
          disabled={pending}
        />
      )}
      {!host.address?.trim() ? (
        <Input
          id="room-host-address"
          name="hostAddress"
          label="호스트 주소"
          maxLength={500}
          value={draft.hostAddress}
          onChange={(e) => field("hostAddress", e.target.value)}
          hint="등록된 호스트 주소가 비어 있을 때만 저장합니다."
          disabled={pending}
        />
      ) : (
        <>
          <input type="hidden" name="hostAddress" value="" />
          <p className="admin-break-anywhere">호스트 주소: {host.address}</p>
        </>
      )}
      <ActionFeedback result={result} />
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "등록 중..." : "운영 방 등록"}
      </Button>
      {result.kind === "error" && (
        <>
          <Link className={linkClass} href={ROOM_PATH}>
            목록에서 등록 여부 확인
          </Link>
          <ConfirmDialog
            id="new-room-attempt"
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
