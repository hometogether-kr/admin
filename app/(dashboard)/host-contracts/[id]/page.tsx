import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ContractCommandForm } from "@/features/host-contracts/command-form";
import {
  getHostContract,
  listContractTemplates,
} from "@/features/host-contracts/queries";
import { stageLabel, timestamp, won } from "@/features/host-contracts/models";
import { ContractRefreshButton } from "@/features/host-contracts/refresh-button";
import { AdminApiError } from "@/lib/api/errors";
export default async function HostContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await getHostContract(id).catch((error) => {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  });
  const templates =
    c.status === "in_progress" ? (await listContractTemplates(id)).items : [];
  const rows = [
    ["집주인", c.hostName ?? "정보 입력 전"],
    ["등록 연락처", c.maskedPhone],
    ["주택", c.address ?? "정보 입력 전"],
    ["월세", won(c.monthlyRentKrw)],
    ["보증금", won(c.depositKrw)],
    [
      "계약 기간",
      c.contractStartDate
        ? `${c.contractStartDate} ~ ${c.contractEndDate}`
        : "최초 계약서 생성 시 확정",
    ],
    ["실제 체결 시각 (한국 시간)", timestamp(c.completedAt)],
    ["생성 시각 (한국 시간)", timestamp(c.createdAt)],
    [
      "계약서 버전",
      c.currentDocumentVersion ? `버전 ${c.currentDocumentVersion}` : "생성 전",
    ],
    ["회사 조건 버전", String(c.conditionsVersion)],
  ];
  return (
    <div className="grid gap-6">
      <Link
        href="/host-contracts"
        className="admin-focus w-fit text-body text-brand underline"
      >
        ← 계약 목록
      </Link>
      <PageHeader
        title={
          c.hostName ? `${c.hostName} · 온라인 계약` : "집주인 온라인 계약 상세"
        }
        description={`계약 번호 ${c.id}`}
        actions={<ContractRefreshButton />}
      />
      <div>
        <Badge
          variant={
            c.status === "completed"
              ? "success"
              : c.status === "closed"
                ? "neutral"
                : "info"
          }
        >
          {stageLabel(c)}
        </Badge>
      </div>
      <section
        className="rounded-panel border border-line bg-surface p-5"
        aria-label="계약 정보"
      >
        <dl className="grid gap-5 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-label text-ink-subtle">{label}</dt>
              <dd className="mt-1 break-words text-body font-medium text-ink-strong">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="grid gap-3 rounded-panel border border-line bg-surface p-5">
        <h2 className="text-section font-semibold text-ink-strong">특약</h2>
        <p className="whitespace-pre-wrap break-words text-body text-ink">
          {c.specialTerms || "등록된 특약이 없습니다."}
        </p>
      </section>
      {c.status === "completed" ? (
        <section className="grid gap-4 rounded-panel border border-line bg-surface p-5">
          <h2 className="text-section font-semibold text-ink-strong">
            체결 계약서 PDF
          </h2>
          {c.pdfStatus === "ready" ? (
            <>
              <p className="text-body text-ink-subtle">
                체결된 버전의 계약서와 서명 증빙이 포함된 PDF입니다. 다운로드 시
                권한을 다시 확인합니다.
              </p>
              <Link
                prefetch={false}
                href={`/host-contracts/${id}/pdf`}
                className="admin-focus w-fit rounded-control bg-brand px-4 py-3 text-body font-semibold text-ink-inverse"
              >
                PDF 다운로드
              </Link>
            </>
          ) : (
            <Alert
              variant={c.pdfStatus === "needs_attention" ? "warning" : "info"}
            >
              {c.pdfStatus === "needs_attention"
                ? "PDF 생성에 운영 확인이 필요합니다. 재처리를 요청할 수 있습니다."
                : "PDF를 생성·보관하고 있습니다. 잠시 후 새로고침해 주세요."}
            </Alert>
          )}
        </section>
      ) : null}
      {c.status === "completed" && c.pdfStatus === "needs_attention" ? (
        <ContractCommandForm key={`pdf-${c.version}`} contract={c} kind="pdf" />
      ) : null}
      {c.status === "in_progress" ? (
        <>
          {!c.templateVersionId ? (
            <Alert variant="warning">
              계약서 템플릿을 지정해야 집주인이 계약서를 생성할 수 있습니다.
            </Alert>
          ) : null}
          <ContractCommandForm
            key={`conditions-${c.version}`}
            contract={c}
            templates={templates}
            kind="conditions"
          />
          <section className="grid gap-3 rounded-panel border border-line bg-surface p-5">
            <h2 className="text-section font-semibold text-ink-strong">
              계약 링크 발송
            </h2>
            <p className="text-body text-ink-subtle">
              홈투게더_집주인 카카오톡 채널 발송은 업체 연결 후 활성화됩니다.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button disabled>계약 시작 링크 발송</Button>
              <Button disabled>링크 재발송</Button>
            </div>
          </section>
          <ContractCommandForm
            key={`close-${c.version}`}
            contract={c}
            kind="close"
          />
        </>
      ) : null}
      {c.status === "closed" ? (
        <Alert>
          진행이 종료된 계약입니다. 기존 접근 링크와 서명 인증을 사용할 수
          없습니다.
        </Alert>
      ) : null}
    </div>
  );
}
