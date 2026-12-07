import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { getSettlementTransactions } from "@/features/settlements/data";
import { pageNumber, SETTLEMENTS } from "@/features/settlements/models";
import { SettlementPages, SettlementTransactions } from "@/features/settlements/views";
import { AdminApiError } from "@/lib/api/errors";

export default async function SettlementsPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const page = pageNumber((await searchParams).page);

  let transactions;
  try {
    transactions = await getSettlementTransactions(page);
  } catch (error) {
    if (!(error instanceof AdminApiError)) throw error;
    return (
      <section className="grid gap-5">
        <PageHeader title="정산 관리" />
        <Alert variant="error" title="검증 입금을 불러오지 못했습니다">
          계약관리 기능이 활성화되어 있는지 확인한 뒤 다시 조회해 주세요.
        </Alert>
      </section>
    );
  }

  return (
    <section className="grid gap-5">
      <PageHeader title="정산 관리" description="검증된 입금을 조회하고 계약의 납부 회차에 배분합니다." />
      <SettlementTransactions items={transactions.items} />
      <SettlementPages meta={transactions.meta} href={(next) => next === 1 ? SETTLEMENTS : `${SETTLEMENTS}?page=${next}`} />
    </section>
  );
}
