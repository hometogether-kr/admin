import { notFound, redirect } from "next/navigation";
import { AdminApiError } from "@/lib/api/errors";
import { idSchema } from "@/features/operation/schemas";
import { readContract } from "@/features/operation-contracts/queries";
import { contractHref } from "@/features/operation-contracts/models";
import { ContractManagement } from "@/features/operation-contracts/management-editor";
import { kstToday } from "@/features/operation-contracts/management-models";
export default async function ContractDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  if (id !== id.toLowerCase()) redirect(contractHref(id));
  let contract;
  try {
    contract = await readContract(id);
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  return (
    <ContractManagement
      key={contract.id}
      contract={contract}
      today={kstToday()}
    />
  );
}
