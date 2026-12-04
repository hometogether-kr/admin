"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Alert } from "@/components/ui/alert";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";
import type { OperatingRoom } from "@/lib/api/operation-schemas";
import { changeRoomLink } from "./actions";
import { roomLinkState, type ConflictAcceptance } from "./link-state";
import { linkStatuses, holdReason } from "./presentation";
import type { Candidate } from "./schemas";
import { linkClass } from "./ui";
export function RoomLinkForm({
  room,
  candidates,
}: {
  readonly room: OperatingRoom;
  readonly candidates: readonly Candidate[];
}) {
  const [result, action, pending] = useActionState(
    changeRoomLink.bind(null, room.id),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const [change, setChange] = useState(
    room.link.status === "confirmed" ? "unlink" : "confirm",
  );
  const [selection, setSelection] = useState("");
  const [manual, setManual] = useState("");
  const [checked, setChecked] = useState(false);
  const [acceptance, setAcceptance] = useState<ConflictAcceptance>(null);
  const form = useRef<HTMLFormElement>(null);
  const { current, conflicted, needsAcknowledgment, canConfirm } =
    roomLinkState(room, result, acceptance);
  const siteId = selection === "manual" ? manual : selection;
  const disabled =
    pending ||
    needsAcknowledgment ||
    current.version === 2_147_483_647 ||
    (change === "confirm" && (!canConfirm || !checked || !siteId));
  return (
    <form
      action={action}
      ref={form}
      onSubmit={(event) => {
        if (disabled) event.preventDefault();
      }}
      aria-busy={pending}
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
    >
      <p className="font-semibold">사이트 매물 연결</p>
      <p>
        현재 상태: {linkStatuses[current.link.status]}{" "}
        {current.link.siteRoomId && (
          <Link
            className={linkClass}
            href={`/rooms/${current.link.siteRoomId}`}
          >
            {current.link.siteRoomTitle ?? "연결된 매물"}
          </Link>
        )}
      </p>
      <p className="admin-break-anywhere">
        운영 방: {current.name} · 호스트: {current.host.name} · 주소:{" "}
        {current.host.address ?? "미입력"}
      </p>
      {current.scheduleHold.active && (
        <Alert variant="warning">
          {holdReason(current.scheduleHold.reason)}. 보류 중에는 연결을 확정할
          수 없습니다.
        </Alert>
      )}
      {current.link.status === "confirmed" && (
        <p className="text-compact text-ink-subtle">
          다른 매물로 바꾸려면 현재 연결을 먼저 해제해 주세요.
        </p>
      )}
      <ActionFeedback result={result} />
      {conflicted && (
        <div className="grid gap-3 rounded-control border border-line p-4">
          <p>
            변경 전 기준: {linkStatuses[room.link.status]} / 최신 상태:{" "}
            {linkStatuses[current.link.status]} · 버전 {current.version}
          </p>
          <p>
            선택한 입력은 유지했습니다. 최신 연결·보류 상태를 확인한 뒤 다시
            요청해 주세요.
          </p>
          <Button
            disabled={pending || !needsAcknowledgment}
            onClick={() => setAcceptance({ result, version: current.version })}
          >
            {needsAcknowledgment
              ? "최신 상태를 확인했습니다"
              : "최신 상태 확인 완료"}
          </Button>
        </div>
      )}
      <input type="hidden" name="expectedVersion" value={current.version} />
      <Select
        id="room-link-action"
        label="변경할 연결 상태"
        name="action"
        value={change}
        onChange={(e) => {
          setChange(e.target.value);
          setChecked(false);
        }}
        disabled={pending}
        options={[
          { value: "confirm", label: "매물 연결 확정", disabled: !canConfirm },
          { value: "review", label: "검토 중으로 변경" },
          { value: "unlink", label: "연결 해제" },
        ]}
      />
      {change === "confirm" ? (
        <>
          <Select
            id="room-link-candidate"
            label="연결 후보"
            value={selection}
            disabled={pending || !canConfirm}
            onChange={(e) => {
              setSelection(e.target.value);
              setChecked(false);
            }}
            options={[
              { value: "", label: "매물을 선택해 주세요" },
              ...candidates.map((c) => ({
                value: c.siteRoomId,
                label: `${c.title} · ${[c.addressRoad, c.addressDetail].filter(Boolean).join(" ")}${c.linkedOperatingRoomId && c.linkedOperatingRoomId !== room.id ? " (다른 운영 방 연결 중)" : ""}`,
                disabled: Boolean(
                  c.linkedOperatingRoomId &&
                  c.linkedOperatingRoomId !== room.id,
                ),
              })),
              { value: "manual", label: "매물 ID 직접 입력" },
            ]}
          />
          {candidates.length === 0 && (
            <p>
              주소가 일치하는 후보가 없습니다. 호스트 주소를 확인하거나 사이트
              매물 ID로 직접 지정해 주세요.
            </p>
          )}
          {selection === "manual" && (
            <Input
              id="room-link-manual"
              label="사이트 매물 ID"
              value={manual}
              onChange={(e) => {
                setManual(e.target.value);
                setChecked(false);
              }}
              hint="사이트 매물 상세 주소의 UUID를 복사해 주세요. 연결 가능 여부는 저장 시 다시 확인합니다."
              disabled={pending || !canConfirm}
              required
            />
          )}
          <input type="hidden" name="siteRoomId" value={siteId} />
          <label className="flex items-start gap-2 text-body">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              disabled={pending || !canConfirm}
            />
            <span>호스트와 매물 주소가 같은 집인지 확인했습니다.</span>
          </label>
          <Button type="submit" variant="primary" disabled={disabled}>
            {pending ? "변경 중..." : "매물 연결 확정"}
          </Button>
        </>
      ) : (
        <>
          <input type="hidden" name="siteRoomId" value="" />
          <ConfirmDialog
            id="room-link-change"
            title="연결 상태를 변경할까요?"
            description="사이트 매물과의 확정 연결이 해제됩니다. 기존 계약은 삭제하지 않습니다."
            triggerLabel={
              change === "unlink" ? "연결 해제" : "검토 중으로 변경"
            }
            confirmLabel="상태 변경"
            onConfirm={() => form.current?.requestSubmit()}
            disabled={disabled}
          />
        </>
      )}
    </form>
  );
}
