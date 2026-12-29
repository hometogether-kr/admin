import Link from "next/link";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import type { hostContractListSchema } from "./schemas";
import { listHref, stageLabel, timestamp, won, type ListQuery } from "./models";
export function HostContractList({
  data,
  query,
}: {
  data: z.infer<typeof hostContractListSchema>;
  query: ListQuery;
}) {
  return (
    <section className="grid gap-4" aria-label="집주인 온라인 계약 목록">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-section font-semibold text-ink-strong">
          계약 목록
        </h2>
        <p className="text-body text-ink-subtle">
          총 {data.total.toLocaleString("ko-KR")}건 · {data.page}페이지
        </p>
      </div>
      {data.items.length === 0 ? (
        <div className="rounded-panel border border-line bg-surface p-10 text-center">
          <p className="text-body font-semibold text-ink-strong">
            조회 조건에 맞는 계약이 없습니다.
          </p>
          <p className="mt-2 text-body text-ink-subtle">
            새 계약 초안을 만들거나 다른 진행 상태를 선택해 주세요.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-panel border border-line bg-surface">
          <table className="w-full text-left text-body">
            <caption className="sr-only">
              계약별 집주인, 금액, 진행 단계와 체결 시각
            </caption>
            <thead className="border-b border-line bg-surface-subtle text-ink-subtle">
              <tr>
                {[
                  "집주인 / 연락처",
                  "계약 조건",
                  "진행 단계",
                  "생성 / 체결 시각",
                  "상세",
                ].map((t) => (
                  <th
                    key={t}
                    scope="col"
                    className="whitespace-nowrap px-5 py-3 font-medium"
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-line-subtle last:border-0"
                >
                  <td className="px-5 py-4">
                    <p className="font-semibold text-ink-strong">
                      {c.hostName ?? "정보 입력 전"}
                    </p>
                    <p className="mt-1 whitespace-nowrap text-ink-subtle">
                      {c.maskedPhone}
                    </p>
                    <p className="mt-1 max-w-xs break-words text-label text-ink-subtle">
                      {c.address ?? "주택 정보 미입력"}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    월세 {won(c.monthlyRentKrw)}
                    <br />
                    <span className="text-ink-subtle">
                      보증금 {won(c.depositKrw)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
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
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-label text-ink-subtle">
                    생성 {timestamp(c.createdAt)}
                    <br />
                    체결 {timestamp(c.completedAt)}
                  </td>
                  <td className="px-5 py-4">
                    <Link
                      className="admin-focus whitespace-nowrap font-semibold text-brand underline underline-offset-4"
                      href={`/host-contracts/${c.id}`}
                      prefetch={false}
                      aria-label={`${c.hostName ?? c.maskedPhone} 계약 상세`}
                    >
                      상세 보기
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav
        aria-label="계약 목록 페이지"
        className="flex justify-end gap-4 text-body"
      >
        {data.page > 1 ? (
          <Link
            className="admin-focus text-brand underline"
            href={listHref(query, data.page - 1)}
          >
            이전
          </Link>
        ) : null}
        {data.page < data.totalPages ? (
          <Link
            className="admin-focus text-brand underline"
            href={listHref(query, data.page + 1)}
          >
            다음
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
