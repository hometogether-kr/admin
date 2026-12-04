import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { readRooms } from "@/features/operation/queries";
import {
  parseRoomQuery,
  roomListHref,
  roomHref,
  customerHref,
  ROOM_PATH,
  type SearchParams,
} from "@/features/operation/query-state";
import {
  linkStatuses,
  money,
  holdReason,
} from "@/features/operation/presentation";
import { DataTable, PageLinks, linkClass } from "@/features/operation/ui";
export default async function RoomsPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const query = parseRoomQuery(await searchParams);
  const data = await readRooms(query);
  if (query.page > Math.max(1, data.totalPages))
    redirect(roomListHref({ ...query, page: Math.max(1, data.totalPages) }));
  return (
    <div className="grid gap-5">
      <PageHeader
        title="운영 방·일정"
        description="운영 방과 사이트 매물의 연결, 계약 일정·보류 상태를 확인합니다."
        actions={
          <Link className={linkClass} href={`${ROOM_PATH}/new`}>
            운영 방 등록
          </Link>
        }
      />
      <form
        action={ROOM_PATH}
        className="grid gap-3 items-end sm:grid-cols-2 xl:grid-cols-5"
      >
        <Input
          id="room-filter-name"
          label="방·호스트 이름"
          name="name"
          defaultValue={query.name}
          maxLength={100}
        />
        <Select
          id="room-filter-link"
          label="연결 상태"
          name="linkStatus"
          defaultValue={query.linkStatus ?? ""}
          options={[
            { value: "", label: "전체" },
            ...Object.entries(linkStatuses).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <Select
          id="room-filter-hold"
          label="일정 보류"
          name="scheduleHold"
          defaultValue={
            query.scheduleHold === undefined ? "" : String(query.scheduleHold)
          }
          options={[
            { value: "", label: "전체" },
            { value: "true", label: "보류 중" },
            { value: "false", label: "보류 아님" },
          ]}
        />
        <Select
          id="room-filter-limit"
          label="페이지당 항목"
          name="limit"
          defaultValue={String(query.limit)}
          options={[20, 50, 100].map((n) => ({
            value: String(n),
            label: `${n}개`,
          }))}
        />
        {query.hostId && (
          <input type="hidden" name="hostId" value={query.hostId} />
        )}
        <div className="flex gap-3 items-center">
          <Button type="submit">검색</Button>
          <Link className={linkClass} href={ROOM_PATH}>
            초기화
          </Link>
        </div>
      </form>
      <p className="text-compact text-ink-subtle">
        총 {data.total.toLocaleString("ko-KR")}개
        {query.hostId && " · 선택한 호스트의 방만 표시"}
      </p>
      <DataTable
        caption="운영 방 목록"
        columns={[
          { key: "name", label: "방 이름" },
          { key: "host", label: "호스트" },
          { key: "rent", label: "월세" },
          { key: "link", label: "매물 연결" },
          { key: "hold", label: "일정·관리 상태" },
        ]}
        rows={data.items.map((r) => ({
          key: r.id,
          cells: [
            <Link key="room" className={linkClass} href={roomHref(r.id)}>
              {r.name}
            </Link>,
            <Link
              key="host"
              className={linkClass}
              href={customerHref(r.host.id)}
            >
              {r.host.name}
            </Link>,
            money(r.monthlyRentKrw),
            linkStatuses[r.link.status],
            [
              r.scheduleHold.active
                ? holdReason(r.scheduleHold.reason)
                : "일정 보류 없음",
              r.underMaintenance ? "관리 필요" : null,
            ]
              .filter(Boolean)
              .join(" · "),
          ],
        }))}
      />
      <PageLinks
        page={data.page}
        totalPages={data.totalPages}
        href={(page) => roomListHref({ ...query, page })}
      />
    </div>
  );
}
