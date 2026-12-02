"use client";

import { useActionState } from "react";

import { ActionFeedback } from "@/components/admin/action-feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { INITIAL_ADMIN_ACTION_RESULT } from "@/lib/actions/result";

import { updateRoomIntakeStatus } from "./actions";
import { ROOM_INTAKE_MAX_VERSION, type RoomIntakeStatus } from "./constants";
import {
  ROOM_INTAKE_STATUS_META,
  ROOM_INTAKE_STATUS_OPTIONS,
} from "./presentation";

export function RoomIntakeStatusForm({
  id,
  status,
  version,
}: {
  readonly id: string;
  readonly status: RoomIntakeStatus;
  readonly version: number;
}) {
  const [result, action, pending] = useActionState(
    updateRoomIntakeStatus.bind(null, id),
    INITIAL_ADMIN_ACTION_RESULT,
  );
  const canChange = version < ROOM_INTAKE_MAX_VERSION;
  const current = ROOM_INTAKE_STATUS_META[status];

  return (
    <form
      action={action}
      aria-busy={pending}
      className="grid gap-4 rounded-panel border border-line bg-surface p-4"
    >
      <p className="flex flex-wrap items-center gap-2 text-body">
        <span className="font-semibold text-ink-strong">현재 상담 상태</span>
        <Badge variant={current.variant}>{current.label}</Badge>
      </p>
      <input name="expectedVersion" type="hidden" value={version} />
      <div className="flex flex-wrap items-end gap-3">
        <Select
          className="min-w-36"
          defaultValue=""
          disabled={pending || !canChange}
          hint={
            canChange
              ? undefined
              : "이 접수의 상태는 더 이상 변경할 수 없습니다."
          }
          id="room-intake-detail-status"
          key={version}
          label="변경할 상태"
          name="status"
          options={[
            { value: "", label: "상태 선택", disabled: true },
            ...ROOM_INTAKE_STATUS_OPTIONS.filter(
              ({ value }) => value !== status,
            ),
          ]}
          required
        />
        <Button
          disabled={pending || !canChange}
          type="submit"
          variant="primary"
        >
          {pending ? "저장 중..." : "상태 저장"}
        </Button>
      </div>
      <ActionFeedback result={result} />
    </form>
  );
}
