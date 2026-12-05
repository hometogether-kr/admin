import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { AdminApiError } from "@/lib/api/errors";
import { idSchema } from "@/features/operation/schemas";
import { linkClass } from "@/features/operation/ui";
import type { SearchParams } from "@/features/operation/query-state";
import { readSchedule } from "@/features/operation/queries";
import { readApplication } from "@/features/operation-applications/queries";
import { applicationHref } from "@/features/operation-applications/models";
import { ContractPicker } from "@/features/operation-contracts/picker";
import { ApplicationConfirmation } from "@/features/operation-contracts/confirmation-form";
import { ContractSchedulePreview } from "@/features/operation-contracts/schedule-preview";
import {
  parseSelection,
  confirmationHref,
  contractHref,
} from "@/features/operation-contracts/models";
export default async function ConfirmApplicationPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const parsed = parseSelection(await searchParams);
  const query = {
    roomId: parsed.roomId,
    page: parsed.page,
    limit: parsed.limit,
    name: parsed.name,
  };
  if (id !== id.toLowerCase()) redirect(confirmationHref(id, query));
  let application;
  try {
    application = await readApplication(id, confirmationHref(id, query));
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  const header = (
    <PageHeader
      title={`${application.applicantName}의 신청 계약 확정`}
      eyebrow={
        <Link className={linkClass} href={applicationHref(id)}>
          입주신청 상세
        </Link>
      }
      description="연결된 게스트와 선택한 운영 방으로 오프라인 계약을 생성합니다."
    />
  );
  if (!query.roomId) {
    if (
      application.processingStatus !== "received" ||
      application.linkStatus !== "linked" ||
      application.customer?.type !== "guest"
    )
      return (
        <div className="grid gap-4">
          {header}
          <Alert variant="warning">
            고객 연결된 접수 신청만 계약으로 확정할 수 있습니다.
          </Alert>
          {application.contract && (
            <Link
              className={linkClass}
              href={contractHref(application.contract.id)}
            >
              기존 계약 확인
            </Link>
          )}
          <Link className={linkClass} href={applicationHref(id)}>
            신청 상태·고객 연결 확인
          </Link>
        </div>
      );
    return (
      <div className="grid gap-5">
        {header}
        <p>
          연결 게스트: {application.customer.name} ·{" "}
          {application.customer.phone}
        </p>
        <ContractPicker
          kind="room"
          query={query}
          href={(q) =>
            confirmationHref(id, {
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
      query.roomId,
      { includeEnded: true },
      confirmationHref(id, query),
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
      <ApplicationConfirmation
        key={`${id}:${schedule.operatingRoom.id}`}
        application={application}
        schedule={schedule}
      />
    </div>
  );
}
