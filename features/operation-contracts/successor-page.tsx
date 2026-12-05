import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { DefinitionList } from "@/components/ui/definition-list";
import { Alert } from "@/components/ui/alert";
import { AdminApiError } from "@/lib/api/errors";
import { idSchema } from "@/features/operation/schemas";
import { readSchedule } from "@/features/operation/queries";
import type { SearchParams } from "@/features/operation/query-state";
import { customerHref } from "@/features/operation/query-state";
import { linkClass } from "@/features/operation/ui";
import {
  money,
  contractStates,
  label,
} from "@/features/operation/presentation";
import { readContract } from "./queries";
import { ContractPicker } from "./picker";
import { ContractSchedulePreview } from "./schedule-preview";
import { SuccessorRegistration } from "./successor-form";
import { contractHref, parseSelection } from "./models";
import {
  successorHref,
  successorLabels,
  successorEligibility,
  predecessorBoundary,
  type SuccessorMode,
} from "./successor-models";
export async function SuccessorContractPage({
  params,
  searchParams,
  mode,
}: {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<SearchParams>;
  readonly mode: SuccessorMode;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const selection = parseSelection(await searchParams);
  const query = {
    roomId: selection.roomId,
    page: selection.page,
    limit: selection.limit,
    name: selection.name,
  };
  if (id !== id.toLowerCase()) redirect(successorHref(id, mode, query));
  let previous;
  try {
    previous = await readContract(id, successorHref(id, mode, query));
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  const initial = successorEligibility(previous, mode);
  const header = (
    <>
      <PageHeader
        title={`${successorLabels[mode]} 후속 계약 등록`}
        eyebrow={
          <Link className={linkClass} href={contractHref(id)}>
            이전 계약 상세
          </Link>
        }
        description="기존 게스트의 다음 계약을 연결합니다. 이전 계약은 자동 종료하지 않습니다."
      />
      <DefinitionList
        items={[
          { label: "이전 계약", value: previous.id },
          { label: "게스트", value: previous.guest?.name ?? "미확인" },
          { label: "이전 방", value: previous.operatingRoom?.name ?? "미확인" },
          { label: "이전 호스트", value: previous.host?.name ?? "미확인" },
          { label: "처리 상태", value: label(previous.state, contractStates) },
          {
            label: "이전 계약 기간",
            value: `${previous.startDate} ~ ${previous.plannedEndDate}`,
          },
          { label: "실제 퇴실일", value: previous.actualEndDate ?? "미확인" },
          {
            label: "API 검사 기준 확보 종료일",
            value: predecessorBoundary(previous) ?? "미확인",
          },
          {
            label: "이전 월세·보증금",
            value: `${money(previous.monthlyRentKrw)} / ${money(previous.depositKrw)}`,
          },
        ]}
      />
      {previous.guest && (
        <Link
          className={linkClass}
          href={customerHref(previous.guest.id)}
          target="_blank"
          rel="noopener noreferrer"
        >
          게스트 계약 이력·기존 후속 계약 확인 (새 창)
        </Link>
      )}
    </>
  );
  const roomId = mode === "renew" ? previous.operatingRoom?.id : query.roomId;
  if (!roomId) {
    if (!initial.allowed)
      return (
        <div className="grid gap-4">
          {header}
          <Alert variant="warning">{initial.reason}</Alert>
        </div>
      );
    return (
      <div className="grid gap-5">
        {header}
        <ContractPicker
          kind="room"
          query={query}
          excludeRoomId={previous.operatingRoom?.id}
          href={(q) =>
            successorHref(id, "move", {
              roomId: q.roomId,
              page: q.page,
              limit: q.limit,
              name: q.name,
            })
          }
        />
      </div>
    );
  }
  let schedule;
  try {
    schedule = await readSchedule(
      roomId,
      { includeEnded: true },
      successorHref(id, mode, query),
    );
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  if (!schedule.operatingRoom) notFound();
  return (
    <div className="grid gap-6">
      {header}
      <ContractSchedulePreview schedule={schedule} />
      <SuccessorRegistration
        key={`${id}:${mode}:${roomId}`}
        previous={previous}
        mode={mode}
        schedule={schedule}
        initialKey={randomUUID()}
      />
    </div>
  );
}
