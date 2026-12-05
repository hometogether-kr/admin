import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { AdminApiError } from "@/lib/api/errors";
import { idSchema } from "@/features/operation/schemas";
import { linkClass } from "@/features/operation/ui";
import {
  APPLICATION_PATH,
  applicationHref,
} from "@/features/operation-applications/models";
import { readApplication } from "@/features/operation-applications/queries";
import { ApplicationEditor } from "@/features/operation-applications/editor";
import {
  confirmationHref,
  contractHref,
} from "@/features/operation-contracts/models";
export default async function ApplicationDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  if (id !== id.toLowerCase()) redirect(applicationHref(id));
  let application;
  try {
    application = await readApplication(id);
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  return (
    <div className="grid gap-6">
      <PageHeader
        title={`${application.applicantName}의 입주신청`}
        actions={
          application.contract ? (
            <Link
              className={linkClass}
              href={contractHref(application.contract.id)}
            >
              확정된 계약 확인
            </Link>
          ) : application.processingStatus === "received" &&
            application.linkStatus === "linked" &&
            application.customer?.type === "guest" ? (
            <Link className={linkClass} href={confirmationHref(application.id)}>
              방 선택·계약 확정
            </Link>
          ) : undefined
        }
        eyebrow={
          <Link className={linkClass} href={APPLICATION_PATH}>
            입주신청 목록
          </Link>
        }
        description="원본 답변과 정정값을 구분해 확인해 주세요."
      />
      <ApplicationEditor application={application} />
    </div>
  );
}
