import Link from "next/link";

import { Pagination } from "@/components/ui/pagination";
import { TableShell } from "@/components/ui/table-shell";
import { formatDateTime, formatKrw } from "@/features/payments/format";
import {
  settlementDetailHref,
  transactionLabels,
  type SettlementAudit,
  type SettlementPageMeta,
  type SettlementTransaction,
} from "./models";

export const settlementLinkClass =
  "admin-focus admin-interactive font-semibold text-brand underline decoration-transparent underline-offset-4 hover:decoration-current";

export function SettlementPages({ meta, href }: { meta: SettlementPageMeta; href: (page: number) => string }) {
  const { page, totalPages } = meta;
  if (totalPages < 2 && page === 1) return null;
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

export function SettlementTransactions({ items }: { items: readonly SettlementTransaction[] }) {
  return (
    <TableShell
      caption="검증 입금 목록"
      columns={[
        { key: "transaction", label: "원거래", kind: "identifier" },
        { key: "actualAt", label: "입금 시각 (KST)" },
        { key: "received", label: "입금 금액" },
        { key: "unallocated", label: "미배분 잔액" },
        { key: "status", label: "배분 상태" },
      ]}
      rows={items.map((item) => ({
        key: item.id,
        cells: [
          <Link key={item.id} className={settlementLinkClass} href={settlementDetailHref(item.id)}>
            {item.sourceTransactionRef}
          </Link>,
          formatDateTime(item.actualAt),
          formatKrw(item.receivedKrw),
          formatKrw(item.unallocatedKrw),
          transactionLabels[item.state],
        ],
      }))}
      empty="표시할 검증 입금이 없습니다."
    />
  );
}

const actionLabels: Record<SettlementAudit["action"], string> = {
  ALLOCATE: "회차에 배분",
  ALLOCATION_REVIEW: "운영 검토 기록",
  PARTIAL_REVIEW: "일부 입금 확인",
};

export function SettlementAuditTable({ audit }: { audit: readonly SettlementAudit[] }) {
  return (
    <TableShell
      caption="입금 처리 이력"
      columns={[
        { key: "createdAt", label: "처리 시각 (KST)" },
        { key: "action", label: "처리" },
        { key: "amount", label: "배분 금액" },
        { key: "remaining", label: "미배분 잔액 변화" },
        { key: "round", label: "회차 ID", kind: "identifier" },
        { key: "reason", label: "사유" },
        { key: "actor", label: "관리자 ID", kind: "identifier" },
      ]}
      rows={audit.map((item) => ({
        key: item.id,
        cells: [
          formatDateTime(item.createdAt),
          actionLabels[item.action],
          item.amountKrw === null ? "—" : formatKrw(item.amountKrw),
          item.beforeUnallocatedKrw === null || item.afterUnallocatedKrw === null
            ? "—"
            : `${formatKrw(item.beforeUnallocatedKrw)} → ${formatKrw(item.afterUnallocatedKrw)}`,
          item.roundId,
          item.reason,
          item.actorId,
        ],
      }))}
      empty="아직 처리 이력이 없습니다."
    />
  );
}
