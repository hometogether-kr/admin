import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { CreateContractForm } from "@/features/host-contracts/create-form";
import { HostContractList } from "@/features/host-contracts/list-view";
import { listHref, parseListQuery } from "@/features/host-contracts/models";
import { listHostContracts } from "@/features/host-contracts/queries";
import { ContractRefreshButton } from "@/features/host-contracts/refresh-button";
export default async function HostContractsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams);
  const data = await listHostContracts(query);
  if (query.page > Math.max(1, data.totalPages))
    redirect(listHref(query, Math.max(1, data.totalPages)));
  return (
    <div className="grid gap-6">
      <PageHeader
        title="집주인 온라인 계약"
        description="회사와 집주인 간 온라인 계약을 생성하고, 서명 진행과 체결 PDF를 관리합니다."
        actions={<ContractRefreshButton />}
      />
      <Alert title="카카오 발송 연결 대기" variant="info">
        계약 시작·재발송 링크와 PDF 사본 안내는 발송 업체 연결 후 사용할 수
        있습니다. 현재 자동 발송은 실행되지 않습니다.
      </Alert>
      <form
        action="/host-contracts"
        method="get"
        aria-label="계약 목록 조회 조건"
        className="flex flex-wrap items-end gap-3 rounded-panel border border-line bg-surface p-4"
      >
        <Select
          id="contract-status"
          name="status"
          label="진행 상태"
          defaultValue={query.status ?? ""}
          options={[
            { value: "", label: "전체" },
            { value: "in_progress", label: "진행 중" },
            { value: "completed", label: "체결 완료" },
            { value: "closed", label: "진행 종료" },
          ]}
        />
        <Button type="submit">조회</Button>
      </form>
      <HostContractList data={data} query={query} />
      <CreateContractForm />
    </div>
  );
}
