import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { linkClass, PageLinks } from "@/features/operation/ui";
import { parseMemberSearch } from "@/features/users/kakao-sync-contracts";
import { KakaoSyncMemberTable } from "@/features/users/kakao-sync-member-table";
import { getMemberPage } from "@/features/users/kakao-sync-queries";
import { getUsers } from "@/features/users/queries";
import { UserTable } from "@/features/users/user-table";
import { UserMutationReceipt } from "@/features/users/mutation-receipt";

type SearchParams = Promise<{
  keyword?: string | string[];
  page?: string | string[];
}>;

export default async function UsersPage({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  const query = parseMemberSearch(await searchParams);
  const members = await getMemberPage(query);

  if (members !== null) {
    const totalPages = Math.min(
      10_000,
      Math.max(1, Math.ceil(members.total / members.limit)),
    );
    const href = (page: number) => {
      const params = new URLSearchParams();
      if (query.keyword) params.set("keyword", query.keyword);
      if (page > 1) params.set("page", String(page));
      const search = params.toString();
      return search ? `/users?${search}` : "/users";
    };
    if (query.page > totalPages) redirect(href(totalPages));

    return (
      <div className="grid gap-6">
        <PageHeader
          title="사용자 관리"
          actions={
            <Link
              className={linkClass}
              href="/users/link-requests"
              prefetch={false}
            >
              운영 고객 연결 요청
            </Link>
          }
        />
        <UserMutationReceipt surface="list" />
        <form action="/users" className="flex flex-wrap items-end gap-3">
          <Input
            className="min-w-56"
            id="member-keyword"
            label="이름·전화번호·회원번호"
            name="keyword"
            defaultValue={query.keyword}
            maxLength={100}
          />
          <Button type="submit">검색</Button>
          {query.keyword ? (
            <Link className={`${linkClass} self-center`} href="/users">
              초기화
            </Link>
          ) : null}
        </form>
        <p className="text-compact text-ink-subtle">
          총 {members.total.toLocaleString("ko-KR")}명
        </p>
        <KakaoSyncMemberTable users={members.items} />
        <PageLinks page={members.page} totalPages={totalPages} href={href} />
      </div>
    );
  }

  const users = await getUsers();
  return (
    <div className="grid gap-6">
      <PageHeader
        description="검색·페이지 이동은 지원하지 않습니다."
        title="사용자 관리"
      />
      <UserMutationReceipt surface="list" />
      {users.length === 0 ? (
        <EmptyState
          description="잠시 후 다시 확인해 주세요."
          title="사용자가 없습니다"
        />
      ) : (
        <UserTable users={users} />
      )}
    </div>
  );
}
