import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  TableShell,
  type AdminTableColumn,
  type AdminTableRow,
} from "@/components/ui/table-shell";
import {
  ROOM_INTAKE_LIST_PATH,
  ROOM_INTAKE_MAX_PAGE_SIZE,
  roomIntakeDetailHref,
} from "./constants";
import {
  formatRoomIntakeDateTime,
  formatRoomIntakePrice,
  ROOM_INTAKE_STATUS_META,
  ROOM_INTAKE_STATUS_OPTIONS,
} from "./presentation";
import { roomIntakeListHref, type RoomIntakeListQuery } from "./query-state";
import type { RoomIntakeList } from "./schema";

const COLUMNS = [
  { key: "property", label: "아파트·지역" },
  { key: "contact", label: "신청자·연락처" },
  { key: "rooms", label: "제공 방" },
  { key: "rent", label: "방 1개 월세" },
  { key: "status", label: "상담 상태" },
  { key: "received", label: "접수 시각" },
] as const satisfies readonly AdminTableColumn[];

const filterOptions = [
  { value: "", label: "전체 상태" },
  ...ROOM_INTAKE_STATUS_OPTIONS,
];

export function RoomIntakeListView({
  data,
  query,
}: {
  readonly data: RoomIntakeList;
  readonly query: RoomIntakeListQuery;
}) {
  const { page, total, items } = data;
  const lastPage = Math.max(1, data.totalPages);
  const rows: readonly AdminTableRow[] = items.map((item) => {
    const status = ROOM_INTAKE_STATUS_META[item.status];
    return {
      key: item.id,
      cells: [
        <div className="grid gap-1" key="property">
          <Link
            className="admin-focus font-semibold text-brand underline-offset-4 hover:underline"
            href={roomIntakeDetailHref(item.id)}
            prefetch={false}
          >
            {item.apartmentName}
          </Link>
          <span className="text-label text-ink-subtle">{item.areaName}</span>
        </div>,
        <div className="grid gap-1" key="contact">
          <span>{item.contactName}</span>
          <a
            className="admin-focus whitespace-nowrap text-brand hover:underline"
            href={`tel:${item.contactPhone}`}
          >
            {item.contactPhone}
          </a>
        </div>,
        `${item.offeredRoomCount}개`,
        formatRoomIntakePrice(item.monthlyRent),
        <Badge key="status" variant={status.variant}>
          <span className="whitespace-nowrap">{status.label}</span>
        </Badge>,
        <time dateTime={item.createdAt} key="received">
          {formatRoomIntakeDateTime(item.createdAt)}
        </time>,
      ],
    };
  });

  return (
    <div className="grid gap-4">
      <form
        action={ROOM_INTAKE_LIST_PATH}
        aria-label="간편 매물 접수 필터"
        className="grid items-end gap-4 rounded-panel border border-line-subtle bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        key={roomIntakeListHref(query, page)}
        method="get"
      >
        <Select
          defaultValue={query.status ?? ""}
          id="room-intake-list-status"
          label="상담 상태"
          name="status"
          options={filterOptions}
        />
        <Input
          defaultValue={query.limit}
          id="room-intake-list-limit"
          label="페이지당 항목"
          max={ROOM_INTAKE_MAX_PAGE_SIZE}
          min={1}
          name="limit"
          required
          type="number"
        />
        <Button type="submit" variant="primary">
          필터 적용
        </Button>
      </form>
      <p className="text-compact text-ink-subtle">
        총{" "}
        <strong className="text-ink-strong">
          {total.toLocaleString("ko-KR")}
        </strong>
        건
      </p>
      <TableShell
        caption="간편 매물 접수 목록"
        columns={COLUMNS}
        empty={
          <EmptyState
            description={
              query.status
                ? "상담 상태 필터를 변경해 보세요."
                : "간편 매물 신청이 들어오면 여기에 표시됩니다."
            }
            title={
              query.status
                ? "선택한 상태의 접수가 없습니다"
                : "간편 매물 접수가 없습니다"
            }
          />
        }
        rows={rows}
      />
      <Pagination
        currentPage={page}
        firstHref={page > 1 ? roomIntakeListHref(query, 1) : undefined}
        previousHref={
          page > 1 ? roomIntakeListHref(query, page - 1) : undefined
        }
        nextHref={
          page < lastPage ? roomIntakeListHref(query, page + 1) : undefined
        }
        lastHref={
          page < lastPage ? roomIntakeListHref(query, lastPage) : undefined
        }
        totalPages={lastPage}
      />
    </div>
  );
}
