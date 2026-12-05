import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { AdminApiError } from "@/lib/api/errors";
import type { SearchParams } from "@/features/operation/query-state";
import { readCustomer, readSchedule } from "@/features/operation/queries";
import { ContractPicker } from "@/features/operation-contracts/picker";
import { ContractRegistration } from "@/features/operation-contracts/registration-form";
import { ContractSchedulePreview } from "@/features/operation-contracts/schedule-preview";
import {
  contractNewHref,
  parseSelection,
} from "@/features/operation-contracts/models";
export default async function NewContractPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const query = parseSelection(await searchParams);
  const returnTo = contractNewHref(query);
  let guest;
  try {
    guest = query.guestId ? await readCustomer(query.guestId, returnTo) : null;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  if (guest && guest.type !== "guest") notFound();
  if (!guest || !query.roomId)
    return (
      <div className="grid gap-5">
        <PageHeader
          title="오프라인 계약 등록"
          description="운영 게스트와 방을 선택한 뒤 계약 조건을 입력합니다."
        />
        <ContractPicker
          kind={guest ? "room" : "guest"}
          query={query}
          href={contractNewHref}
        />
      </div>
    );
  let schedule;
  try {
    schedule = await readSchedule(
      query.roomId,
      { includeEnded: true },
      returnTo,
    );
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  if (!schedule.operatingRoom) notFound();
  return (
    <div className="grid gap-6">
      <PageHeader
        title="오프라인 계약 등록"
        description="입주일·예정 퇴실일과 금액을 확인해 등록합니다."
      />
      <ContractSchedulePreview schedule={schedule} />
      <ContractRegistration
        key={`${guest.id}:${schedule.operatingRoom.id}`}
        guest={{ id: guest.id, name: guest.name, phone: guest.phone }}
        schedule={schedule}
        initialKey={randomUUID()}
      />
    </div>
  );
}
