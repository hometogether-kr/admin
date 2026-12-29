import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { HostConsultationSectionNavigation } from "@/features/host-consultations/section-navigation";
import { formatHostConsultationDateTime } from "@/features/host-consultations/presentation";
import { detailPath, pagePath, karrotList } from "@/features/karrot/schema";
import { readAdminApi } from "@/lib/api/client";

export default async function KarrotPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const value = (await searchParams).page;
  const page = typeof value === "string" && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
  const { items, totalPages } = await readAdminApi({
    operationId: "KRT-01", query: { page },
    responseSchema: karrotList, returnTo: pagePath(page),
  });
  if (page > Math.max(totalPages, 1)) redirect(pagePath(Math.max(totalPages, 1)));
  const columns = "grid grid-cols-[2fr_1fr_1fr_1fr] items-center gap-3 px-4 py-3";
  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader title="당근 상담" />
      <HostConsultationSectionNavigation activeSection="karrot" />
      {items.length ? (
        <div className="overflow-x-auto rounded-panel border border-line bg-surface">
          <div className="min-w-[530px] divide-y divide-line-subtle">
            <div className={columns + " bg-surface-muted text-label font-semibold text-ink-subtle"}>
              <span>접수일시</span><span>이름</span><span>지역</span><span>상담상태</span>
            </div>
            {items.map((item) => (
              <Link key={item.id} href={detailPath(item.id)} prefetch={false}
                className={columns + " admin-focus text-body hover:bg-surface-subtle focus-visible:bg-surface-subtle"}>
                <time dateTime={item.submittedAt}>{formatHostConsultationDateTime(item.submittedAt)}</time>
                <span className="font-semibold text-ink-strong">{item.name || "미입력"}</span>
                <span>{item.region || "미입력"}</span>
                <span><Badge variant={item.completed ? "neutral" : "accent"}>{item.completed ? "상담완료" : "신규접수"}</Badge></span>
              </Link>
            ))}
          </div>
        </div>
      ) : <EmptyState title="접수된 당근 상담이 없습니다" description="연동한 리드폼에 새 신청이 들어오면 여기에 표시됩니다." />}
      {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages}
        firstHref={page > 1 ? pagePath(1) : undefined}
        lastHref={page < totalPages ? pagePath(totalPages) : undefined}
        previousHref={page > 1 ? pagePath(page - 1) : undefined}
        nextHref={page < totalPages ? pagePath(page + 1) : undefined} />}
    </div>
  );
}
