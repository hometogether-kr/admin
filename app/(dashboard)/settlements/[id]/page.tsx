import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { DefinitionList } from "@/components/ui/definition-list";
import { TableShell } from "@/components/ui/table-shell";
import { formatDateTime, formatKrw } from "@/features/payments/format";
import { allocateSettlementDeposit } from "@/features/settlements/actions";
import { AllocationForm } from "@/features/settlements/allocation-form";
import { getSettlementRounds, getSettlementTransaction } from "@/features/settlements/data";
import {
  allocationLimit, pageNumber, roundStatus, SETTLEMENTS,
  settlementDetailHref, settlementId, transactionLabels,
} from "@/features/settlements/models";
import {
  SettlementAuditTable, SettlementPages, settlementLinkClass,
} from "@/features/settlements/views";
import { AdminApiError } from "@/lib/api/errors";

export default async function SettlementDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ roundPage?: string | string[]; auditPage?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const parsed = settlementId.safeParse(id);
  if (!parsed.success) notFound();
  const transactionId = parsed.data.toLowerCase();
  const roundPage = pageNumber(query.roundPage);
  const auditPage = pageNumber(query.auditPage);
  const returnTo = settlementDetailHref(transactionId, { roundPage, auditPage });
  const back = <Link className={settlementLinkClass} href={SETTLEMENTS}>입금 목록</Link>;

  let detail;
  try {
    detail = await getSettlementTransaction(transactionId, auditPage, returnTo);
  } catch (error) {
    if (!(error instanceof AdminApiError)) throw error;
    if (error.status === 404) notFound();
    return (
      <section className="grid gap-5">
        <PageHeader eyebrow={back} title="검증 입금 상세" />
        <Alert variant="error">입금 상세를 불러오지 못했습니다. 목록에서 다시 선택해 주세요.</Alert>
      </section>
    );
  }

  const { transaction, audit, auditMeta } = detail;
  let rounds;
  try {
    rounds = await getSettlementRounds(transaction.contractId, roundPage, returnTo);
  } catch (error) {
    if (!(error instanceof AdminApiError)) throw error;
  }
  const options = (rounds?.items ?? []).flatMap((round) => {
    const limit = allocationLimit(transaction, round);
    return limit > 0 ? [{ id: round.roundId, version: round.version, limit }] : [];
  });
  const allocate = allocateSettlementDeposit.bind(
    null, transactionId, transaction.version, randomUUID(), options,
  );

  return (
    <div className="grid gap-7">
      <PageHeader eyebrow={back} title="검증 입금 상세" />
      <DefinitionList items={[
        { label: "원거래 식별자", value: transaction.sourceTransactionRef },
        { label: "계약 ID", value: transaction.contractId },
        { label: "입금 시각 (KST)", value: formatDateTime(transaction.actualAt) },
        { label: "입금 금액", value: formatKrw(transaction.receivedKrw) },
        { label: "배분 금액", value: formatKrw(transaction.allocatedKrw) },
        { label: "미배분 잔액", value: formatKrw(transaction.unallocatedKrw) },
        { label: "배분 상태", value: transactionLabels[transaction.state] },
        { label: "검증 증빙", value: transaction.evidenceReference },
      ]} />
      {transaction.reviewReason && (
        <Alert variant="warning">
          {transaction.reviewReason === "CONTRACT_CANCELLED"
            ? "취소된 계약의 입금입니다. 처리 이력을 확인해 주세요."
            : "최초 납부 마감으로 운영 검토 이력이 있습니다. 입금이 연결될 회차를 확인해 주세요."}
        </Alert>
      )}
      <section className="grid gap-4" aria-labelledby="settlement-rounds-heading">
        <h2 className="text-section font-semibold text-ink-strong" id="settlement-rounds-heading">계약 납부 회차</h2>
        {rounds ? <>
          <TableShell
            caption="계약 납부 회차"
            columns={[
              { key: "number", label: "회차" },
              { key: "dueDate", label: "납부 기준일 (KST)" },
              { key: "state", label: "납부 상태" },
              { key: "matched", label: "반영된 금액" },
              { key: "remaining", label: "회차 잔액" },
            ]}
            rows={rounds.items.map((round) => ({
              key: round.roundId,
              cells: [
                `${round.roundNumber}회차`, round.dueDate, roundStatus(round), formatKrw(round.matchedKrw),
                round.remainingKrw === null ? "미확정" : formatKrw(round.remainingKrw),
              ],
            }))}
            empty="이 페이지에 계약 회차가 없습니다."
          />
          <SettlementPages meta={rounds.meta} href={(next) => settlementDetailHref(transactionId, { roundPage: next, auditPage })} />
          <AllocationForm
            key={`${transactionId}:${roundPage}`}
            transaction={transaction}
            rounds={rounds.items}
            allocateAction={allocate}
          />
        </> : <Alert variant="error">계약 회차를 불러오지 못했습니다. 다시 조회해 주세요.</Alert>}
      </section>
      <section className="grid gap-4" aria-labelledby="settlement-audit-heading">
        <h2 className="text-section font-semibold text-ink-strong" id="settlement-audit-heading">처리 이력</h2>
        <SettlementAuditTable audit={audit} />
        <SettlementPages meta={auditMeta} href={(next) => settlementDetailHref(transactionId, { roundPage, auditPage: next })} />
      </section>
    </div>
  );
}
