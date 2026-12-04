import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { readCustomers } from "@/features/operation/queries";
import {
  parseCustomerQuery,
  customerListHref,
  customerHref,
  CUSTOMER_PATH,
  type SearchParams,
} from "@/features/operation/query-state";
import {
  customerStatuses,
  dateTime,
  label,
} from "@/features/operation/presentation";
import { DataTable, PageLinks, linkClass } from "@/features/operation/ui";
export default async function CustomersPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const query = parseCustomerQuery(await searchParams);
  const data = await readCustomers(query);
  if (query.page > Math.max(1, data.totalPages))
    redirect(
      customerListHref({ ...query, page: Math.max(1, data.totalPages) }),
    );
  return (
    <div className="grid gap-5">
      <PageHeader
        title="운영 고객"
        description="운영 게스트·호스트와 계약·거주 이력을 관리합니다."
        actions={
          <Link className={linkClass} href={`${CUSTOMER_PATH}/new`}>
            고객 등록
          </Link>
        }
      />
      <form
        action={CUSTOMER_PATH}
        className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <Select
          id="customer-filter-type"
          label="유형"
          name="type"
          defaultValue={query.type ?? ""}
          options={[
            { value: "", label: "전체" },
            { value: "guest", label: "게스트" },
            { value: "host", label: "호스트" },
          ]}
        />
        <Input
          id="customer-filter-name"
          label="이름"
          name="name"
          defaultValue={query.name}
          maxLength={100}
        />
        <Input
          id="customer-filter-phone"
          label="연락처"
          name="phone"
          defaultValue={query.phone}
          maxLength={32}
        />
        <Select
          id="customer-filter-limit"
          label="페이지당 항목"
          name="limit"
          defaultValue={String(query.limit)}
          options={[20, 50, 100].map((n) => ({
            value: String(n),
            label: `${n}개`,
          }))}
        />
        <div className="flex gap-3 items-center">
          <Button type="submit">검색</Button>
          <Link className={linkClass} href={CUSTOMER_PATH}>
            초기화
          </Link>
        </div>
      </form>
      <p className="text-compact text-ink-subtle">
        총 {data.total.toLocaleString("ko-KR")}명
      </p>
      <DataTable
        caption="운영 고객 목록"
        columns={[
          { key: "name", label: "이름" },
          { key: "type", label: "유형" },
          { key: "phone", label: "연락처" },
          { key: "status", label: "상태" },
          { key: "updated", label: "최근 변경" },
        ]}
        rows={data.items.map((c) => ({
          key: c.id,
          cells: [
            <Link key="name" className={linkClass} href={customerHref(c.id)}>
              {c.name}
            </Link>,
            c.type === "host" ? "호스트" : "게스트",
            c.phone,
            label(c.status, customerStatuses),
            dateTime(c.updatedAt),
          ],
        }))}
      />
      <PageLinks
        page={data.page}
        totalPages={data.totalPages}
        href={(page) => customerListHref({ ...query, page })}
      />
    </div>
  );
}
