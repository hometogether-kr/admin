import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AdminApiError } from "@/lib/api/errors";
import { RoomForm } from "@/features/operation/room-form";
import { readCustomer, readCustomers } from "@/features/operation/queries";
import { idSchema } from "@/features/operation/schemas";
import {
  parseCustomerQuery,
  ROOM_PATH,
  CUSTOMER_PATH,
  queryHref,
  type SearchParams,
} from "@/features/operation/query-state";
import { DataTable, PageLinks, linkClass } from "@/features/operation/ui";
export default async function NewRoomPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const path = `${ROOM_PATH}/new`;
  if (params.hostId !== undefined) {
    const id = idSchema.safeParse(params.hostId);
    if (!id.success) notFound();
    let host;
    try {
      host = await readCustomer(id.data, queryHref(path, { hostId: id.data }));
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 404) notFound();
      throw error;
    }
    if (host.type !== "host") notFound();
    return (
      <div className="grid gap-6">
        <PageHeader
          title="운영 방 등록"
          description="사이트에 게시하기 전 운영 방을 등록합니다. 매물 연결은 등록 후 상세에서 진행합니다."
          eyebrow={
            <Link className={linkClass} href={path}>
              다른 호스트 선택 (작성 내용 초기화)
            </Link>
          }
        />
        <RoomForm
          requestKey={randomUUID()}
          host={{ id: host.id, name: host.name, address: host.address }}
        />
      </div>
    );
  }
  const query = parseCustomerQuery({
    page: params.page,
    limit: params.limit,
    name: params.name,
    type: "host",
  });
  const href = (page: number) =>
    queryHref(path, { page, limit: query.limit, name: query.name });
  const data = await readCustomers(query, href(query.page));
  if (query.page > Math.max(1, data.totalPages))
    redirect(href(Math.max(1, data.totalPages)));
  return (
    <div className="grid gap-5">
      <PageHeader
        title="운영 방 등록: 호스트 선택"
        description="방을 등록할 호스트를 먼저 선택해 주세요."
        actions={
          <Link className={linkClass} href={`${CUSTOMER_PATH}/new`}>
            새 호스트 등록
          </Link>
        }
      />
      <form action={path} className="flex flex-wrap gap-3 items-end">
        <Input
          id="host-search"
          label="호스트 이름 검색"
          name="name"
          defaultValue={query.name}
          maxLength={100}
        />
        <Button type="submit">검색</Button>
      </form>
      <DataTable
        caption="방을 등록할 호스트"
        columns={[
          { key: "name", label: "이름" },
          { key: "phone", label: "연락처" },
          { key: "address", label: "주소" },
          { key: "select", label: "선택" },
        ]}
        rows={data.items
          .filter((c) => c.type === "host")
          .map((c) => ({
            key: c.id,
            cells: [
              c.name,
              c.phone,
              c.address ?? "미입력",
              <Link
                key="choose"
                className={linkClass}
                href={queryHref(path, { hostId: c.id })}
              >
                이 호스트 선택
              </Link>,
            ],
          }))}
      />
      <PageLinks page={data.page} totalPages={data.totalPages} href={href} />
    </div>
  );
}
