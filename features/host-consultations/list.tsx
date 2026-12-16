import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import {
  type AdminTableColumn,
  type AdminTableRow,
  TableShell,
} from "@/components/ui/table-shell";
import {
  formatHostConsultationDateTime,
  consultationAnswers,
  hostConsultationStatusMeta,
} from "@/features/host-consultations/presentation";
import {
  hostConsultationListHref,
  type HostConsultationListQuery,
} from "@/features/host-consultations/query-state";
import type { HostConsultationList } from "@/features/host-consultations/schema";

const HOST_CONSULTATION_COLUMNS = [
  { key: "region", label: "상담 지역" },
  { key: "phone", label: "연락처" },
  { key: "house", label: "주택 정보" },
  { key: "equipment", label: "빈방 옵션" },
  { key: "status", label: "상태" },
  { key: "createdAt", label: "신청 시각" },
] as const satisfies readonly AdminTableColumn[];

type HostConsultationListViewProps = {
  readonly data: HostConsultationList;
  readonly query: HostConsultationListQuery;
};

export function HostConsultationListView({
  data,
  query,
}: HostConsultationListViewProps) {
  const totalPages = Math.max(1, data.totalPages);
  const rows: readonly AdminTableRow[] = data.items.map((consultation) => {
    const answers = consultationAnswers(consultation);
    const status = hostConsultationStatusMeta(consultation.status);
    return {
      key: consultation.id,
      cells: [
        <Link
          className="admin-focus admin-break-anywhere font-semibold text-brand underline-offset-4 hover:underline"
          href={`/host-consultations/${consultation.id}`}
          key="region"
        >
          {consultation.regionName}
        </Link>,
        <a
          className="admin-focus text-brand underline-offset-4 hover:underline"
          href={`tel:${consultation.normalizedPhone}`}
          key="phone"
        >
          {consultation.phone}
        </a>,
        ...(["house", "equipment"] as const).map((group) => (
          <div className="grid gap-1 text-compact" key={group}>
            {answers[group].map(({ label, value }) => (
              <span className="whitespace-nowrap" key={label}>
                <span className="text-ink-subtle">{label}</span> {value}
              </span>
            ))}
          </div>
        )),
        <Badge key="status" variant={status.variant}>
          <span className="whitespace-nowrap">{status.label}</span>
        </Badge>,
        <time dateTime={consultation.createdAt} key="createdAt">
          {formatHostConsultationDateTime(consultation.createdAt)}
        </time>,
      ],
    };
  });

  return (
    <div className="grid gap-4">
      <p aria-live="polite" className="text-compact text-ink-subtle">
        총{" "}
        <strong className="text-ink-strong">
          {data.total.toLocaleString("ko-KR")}
        </strong>
        건
      </p>
      <TableShell
        caption="상담 신청 목록"
        columns={HOST_CONSULTATION_COLUMNS}
        empty={
          <EmptyState
            description="현재 필터 조건에 해당하는 상담 신청이 없습니다."
            title="상담 신청이 없습니다"
          />
        }
        rows={rows}
      />
      <Pagination
        currentPage={data.page}
        firstHref={
          data.page > 1 ? hostConsultationListHref(query, 1) : undefined
        }
        lastHref={
          data.page < totalPages
            ? hostConsultationListHref(query, totalPages)
            : undefined
        }
        nextHref={
          data.page < totalPages
            ? hostConsultationListHref(query, data.page + 1)
            : undefined
        }
        previousHref={
          data.page > 1
            ? hostConsultationListHref(query, data.page - 1)
            : undefined
        }
        totalPages={totalPages}
      />
    </div>
  );
}
