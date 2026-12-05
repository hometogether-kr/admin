import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import {
  TableShell,
  type AdminTableColumn,
  type AdminTableRow,
} from "@/components/ui/table-shell";
export const linkClass =
  "admin-focus text-brand underline-offset-4 hover:underline";
export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <h2 className="text-section font-semibold text-ink-strong">{title}</h2>
      {children}
    </section>
  );
}
export function DataTable({
  caption,
  columns,
  rows,
}: {
  readonly caption: string;
  readonly columns: readonly AdminTableColumn[];
  readonly rows: readonly AdminTableRow[];
}) {
  return (
    <TableShell
      caption={caption}
      columns={columns}
      rows={rows}
      empty={
        <EmptyState
          title="표시할 정보가 없습니다"
          description="검색 조건을 변경하거나 새 정보를 등록해 주세요."
        />
      }
    />
  );
}
export function PageLinks({
  page,
  totalPages,
  href,
}: {
  readonly page: number;
  readonly totalPages: number;
  readonly href: (page: number) => string;
}) {
  return (
    <Pagination
      currentPage={page}
      totalPages={Math.max(1, totalPages)}
      firstHref={page > 1 ? href(1) : undefined}
      previousHref={page > 1 ? href(page - 1) : undefined}
      nextHref={page < totalPages ? href(page + 1) : undefined}
      lastHref={page < totalPages ? href(totalPages) : undefined}
    />
  );
}
export function OperationNavigation() {
  return (
    <nav
      aria-label="운영 CRM 구분"
      className="flex flex-wrap gap-3 border-b border-line pb-3"
    >
      <Link className={linkClass} href="/operation/customers">
        운영 고객
      </Link>
      <Link className={linkClass} href="/operation/applications">
        입주신청
      </Link>
      <Link className={linkClass} href="/operation/contracts/new">
        계약 등록
      </Link>
      <Link className={linkClass} href="/operation/rooms">
        운영 방·일정
      </Link>
    </nav>
  );
}
