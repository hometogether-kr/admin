import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import type { OperationSchedule } from "@/features/operation/schemas";
import { DataTable, linkClass } from "@/features/operation/ui";
import { roomHref } from "@/features/operation/query-state";
import {
  contractStates,
  lifecycleLabels,
  label,
  holdReason,
} from "@/features/operation/presentation";
import { contractHref } from "./models";
export function ContractSchedulePreview({
  schedule,
}: {
  readonly schedule: OperationSchedule;
}) {
  const room = schedule.operatingRoom;
  return (
    <div className="grid gap-3">
      <h2 className="text-section font-semibold">선택한 방의 계약 일정</h2>
      <Alert
        variant={
          schedule.moveInAvailability.state === "unknown" ||
          room?.scheduleHold.active
            ? "warning"
            : "info"
        }
      >
        {schedule.moveInAvailability.state === "available"
          ? `API 기준 입주 가능일: ${schedule.moveInAvailability.date}`
          : "입주 가능일 확인 중"}
        {room?.scheduleHold.active
          ? ` · ${holdReason(room.scheduleHold.reason)}`
          : ""}
      </Alert>
      {room?.underMaintenance && (
        <Alert variant="warning">
          관리 필요 표시가 있는 방입니다. 입주 준비 상태를 확인해 주세요.
        </Alert>
      )}
      {room && (
        <Link
          className={linkClass}
          href={roomHref(room.id)}
          target="_blank"
          rel="noopener noreferrer"
        >
          방 상세·일정 확인 (새 창)
        </Link>
      )}
      <p className="text-compact text-ink-subtle">
        확보 종료일은 마지막 날을 포함합니다. 최종 기간 겹침과 보류 여부는 저장
        시 API가 다시 검사합니다.
      </p>
      <DataTable
        caption="등록 전 온라인·오프라인 일정"
        columns={[
          { key: "source", label: "구분" },
          { key: "guest", label: "게스트" },
          { key: "period", label: "계약 기간" },
          { key: "hold", label: "확보 종료일" },
          { key: "state", label: "상태" },
        ]}
        rows={schedule.entries.map((e) => ({
          key: `${e.source}:${e.id}`,
          cells: [
            e.source === "offline" ? (
              <Link
                key="contract"
                className={linkClass}
                href={contractHref(e.id)}
                target="_blank"
                rel="noopener noreferrer"
              >
                오프라인 계약
              </Link>
            ) : (
              "온라인 계약"
            ),
            e.guest.name ?? "미확인",
            `${e.startDate} ~ ${e.plannedEndDate}`,
            e.holdEndDate,
            `${label(e.state, contractStates)} · ${label(e.lifecycle, lifecycleLabels)}${e.periodReviewHold ? " · 검토 보류" : ""}`,
          ],
        }))}
      />
    </div>
  );
}
