import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { DataTable, PageLinks, linkClass } from "@/features/operation/ui";
import { dateTime } from "@/features/operation/presentation";
import {
  customerHref,
  type SearchParams,
} from "@/features/operation/query-state";
import { readApplications } from "@/features/operation-applications/queries";
import {
  APPLICATION_PATH,
  applicationHref,
  applicationListHref,
  parseApplicationQuery,
  processingLabels,
  applicationLinkLabels,
} from "@/features/operation-applications/models";
export default async function ApplicationsPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const query = parseApplicationQuery(await searchParams);
  const data = await readApplications(query);
  if (query.page > Math.max(1, data.totalPages))
    redirect(
      applicationListHref({ ...query, page: Math.max(1, data.totalPages) }),
    );
  return (
    <div className="grid gap-5">
      <PageHeader
        title="입주신청"
        description="접수된 신청을 조회하고 메타정보 정정·고객 연결·이탈 처리를 진행합니다."
      />
      <form
        action={APPLICATION_PATH}
        className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        <Select
          id="application-filter-status"
          name="processingStatus"
          label="처리 상태"
          defaultValue={query.processingStatus ?? ""}
          options={[
            { value: "", label: "전체" },
            ...Object.entries(processingLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <Select
          id="application-filter-link"
          name="linkStatus"
          label="고객 연결 상태"
          defaultValue={query.linkStatus ?? ""}
          options={[
            { value: "", label: "전체" },
            ...Object.entries(applicationLinkLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <Input
          id="application-filter-name"
          name="name"
          label="신청자 이름"
          maxLength={100}
          defaultValue={query.name}
        />
        <Input
          id="application-filter-phone"
          name="phone"
          label="연락처"
          maxLength={32}
          defaultValue={query.phone}
        />
        <Select
          id="application-filter-limit"
          name="limit"
          label="페이지당 항목"
          defaultValue={String(query.limit)}
          options={[20, 50, 100].map((n) => ({
            value: String(n),
            label: `${n}개`,
          }))}
        />
        <div className="flex items-center gap-3">
          <Button type="submit">검색</Button>
          <Link className={linkClass} href={APPLICATION_PATH}>
            초기화
          </Link>
        </div>
      </form>
      <p className="text-compact text-ink-subtle">
        총 {data.total.toLocaleString("ko-KR")}건 · 접수일 최신순
      </p>
      <DataTable
        caption="입주신청 목록"
        columns={[
          { key: "name", label: "신청자" },
          { key: "phone", label: "연락처" },
          { key: "school", label: "학교" },
          { key: "status", label: "처리 상태" },
          { key: "link", label: "고객 연결" },
          { key: "submitted", label: "접수일" },
        ]}
        rows={data.items.map((a) => ({
          key: a.id,
          cells: [
            <Link key="app" className={linkClass} href={applicationHref(a.id)}>
              {a.applicantName}
            </Link>,
            a.phone,
            a.school ?? "미입력",
            processingLabels[a.processingStatus],
            <span key="link">
              {applicationLinkLabels[a.linkStatus]}
              {a.customer && (
                <>
                  {" "}
                  ·{" "}
                  <Link
                    className={linkClass}
                    href={customerHref(a.customer.id)}
                  >
                    {a.customer.name}
                  </Link>
                </>
              )}
            </span>,
            dateTime(a.submittedAt),
          ],
        }))}
      />
      <PageLinks
        page={data.page}
        totalPages={data.totalPages}
        href={(page) => applicationListHref({ ...query, page })}
      />
    </div>
  );
}
