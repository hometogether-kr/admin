import { SuccessorContractPage } from "@/features/operation-contracts/successor-page";
import type { SearchParams } from "@/features/operation/query-state";
export default function RenewContractPage(props: {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<SearchParams>;
}) {
  return <SuccessorContractPage {...props} mode="renew" />;
}
