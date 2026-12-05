import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { DefinitionList } from "@/components/ui/definition-list";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { AdminApiError } from "@/lib/api/errors";
import { readCandidates, readSchedule } from "@/features/operation/queries";
import { idSchema, scheduleQuerySchema } from "@/features/operation/schemas";
import {
  roomHref,
  customerHref,
  ROOM_PATH,
  type SearchParams,
} from "@/features/operation/query-state";
import {
  money,
  contractStates,
  lifecycleLabels,
  linkStatuses,
  label,
  holdReason,
} from "@/features/operation/presentation";
import { Section, DataTable, linkClass } from "@/features/operation/ui";
import { RoomLinkForm } from "@/features/operation/room-link-form";
import {
  contractHref,
  contractNewHref,
} from "@/features/operation-contracts/models";
export default async function RoomDetailPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  if (id !== id.toLowerCase()) redirect(roomHref(id));
  const raw = await searchParams;
  const parsed = scheduleQuerySchema.safeParse({
    from: raw.from || undefined,
    to: raw.to || undefined,
    includeEnded:
      raw.includeEnded === undefined
        ? true
        : raw.includeEnded === "false"
          ? false
          : raw.includeEnded === "true"
            ? true
            : raw.includeEnded,
  });
  const query = parsed.success ? parsed.data : { includeEnded: true };
  let schedule, candidates;
  try {
    [schedule, candidates] = await Promise.all([
      readSchedule(id, query),
      readCandidates(id),
    ]);
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  const room = schedule.operatingRoom;
  if (!room) notFound();
  return (
    <div className="grid gap-6">
      <PageHeader
        title={room.name}
        actions={
          <Link
            className={linkClass}
            href={contractNewHref({ roomId: room.id })}
          >
            이 방에 계약 등록
          </Link>
        }
        eyebrow={
          <Link className={linkClass} href={ROOM_PATH}>
            운영 방 목록
          </Link>
        }
      />
      <DefinitionList
        items={[
          {
            label: "호스트",
            value: (
              <Link className={linkClass} href={customerHref(room.host.id)}>
                {room.host.name}
              </Link>
            ),
          },
          { label: "호스트 주소", value: room.host.address ?? "미입력" },
          { label: "월세", value: money(room.monthlyRentKrw) },
          { label: "관리비", value: money(room.managementFeeKrw) },
          { label: "퇴실비", value: money(room.exitFeeKrw) },
          {
            label: "보증금",
            value: `${money(room.depositKrw)}${room.depositAuto ? " · 자동 계산" : " · 직접 입력"}`,
          },
          { label: "매물 연결", value: linkStatuses[room.link.status] },
          {
            label: "관리 상태",
            value: room.underMaintenance ? "관리 필요" : "별도 관리 표시 없음",
          },
        ]}
      />
      <RoomLinkForm room={room} candidates={candidates.items} />
      <Section title="입주 가능일">
        <Alert
          variant={
            schedule.moveInAvailability.state === "unknown" ? "warning" : "info"
          }
        >
          {schedule.moveInAvailability.state === "available"
            ? `${schedule.moveInAvailability.date}부터 입주 가능`
            : "입주 가능일 확인 중 — 일정 확인 전에는 입주 가능으로 안내하지 마세요."}
          {room.scheduleHold.active &&
            ` · ${holdReason(room.scheduleHold.reason)}`}
        </Alert>
        {!schedule.siteRoom && (
          <p className="text-compact text-ink-subtle">
            확정 연결된 사이트 매물이 없어 오프라인 계약 일정만 표시합니다.
          </p>
        )}
      </Section>
      <Section title="방별 계약 일정">
        <form
          action={roomHref(id)}
          className="grid gap-3 items-end sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            id="schedule-from"
            name="from"
            type="date"
            label="조회 시작일"
            defaultValue={query.from}
          />
          <Input
            id="schedule-to"
            name="to"
            type="date"
            label="조회 종료일"
            defaultValue={query.to}
          />
          <Select
            id="schedule-ended"
            label="종료 일정"
            name="includeEnded"
            defaultValue={String(query.includeEnded)}
            options={[
              { value: "true", label: "종료 일정 포함" },
              { value: "false", label: "진행·예정 일정만" },
            ]}
          />
          <div className="flex gap-3 items-center">
            <Button type="submit">일정 조회</Button>
            <Link className={linkClass} href={roomHref(id)}>
              초기화
            </Link>
          </div>
        </form>
        {!parsed.success && (
          <Alert variant="error">
            조회 날짜는 실제 날짜이며 시작일이 종료일보다 늦지 않아야 합니다.
            전체 일정을 표시합니다.
          </Alert>
        )}
        <p className="text-compact text-ink-subtle">
          확보 종료일은 방을 확보하는 마지막 날을 포함합니다. 입주 가능일은
          필터와 관계없이 전체 계약을 기준으로 계산됩니다.
        </p>
        <DataTable
          caption="온라인·오프라인 계약 일정"
          columns={[
            { key: "source", label: "구분" },
            { key: "guest", label: "게스트" },
            { key: "period", label: "계약 기간" },
            { key: "hold", label: "확보 종료일" },
            { key: "state", label: "상태" },
            { key: "rent", label: "월세" },
          ]}
          rows={schedule.entries.map((entry) => ({
            key: `${entry.source}:${entry.id}`,
            cells: [
              entry.source === "online" ? (
                "온라인"
              ) : (
                <Link
                  key="contract"
                  className={linkClass}
                  href={contractHref(entry.id)}
                >
                  오프라인 계약
                </Link>
              ),
              entry.guest.name ?? "미확인",
              `${entry.startDate} ~ ${entry.plannedEndDate}${entry.actualEndDate ? ` (실제 퇴실 ${entry.actualEndDate})` : ""}`,
              entry.holdEndDate,
              `${label(entry.state, contractStates)} · ${label(entry.lifecycle, lifecycleLabels)}${entry.periodReviewHold ? " · 검토 보류" : ""}`,
              money(entry.monthlyRentKrw),
            ],
          }))}
        />
      </Section>
    </div>
  );
}
