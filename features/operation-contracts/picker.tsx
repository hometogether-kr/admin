import Link from "next/link";
import { redirect } from "next/navigation";
import { readAdminApi } from "@/lib/api/client";
import {
  customerListSchema,
  roomListSchema,
} from "@/features/operation/schemas";
import { DataTable, PageLinks, linkClass } from "@/features/operation/ui";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { money } from "@/features/operation/presentation";
import type { Selection } from "./models";
export async function ContractPicker({
  kind,
  query,
  href,
  excludeRoomId,
}: {
  readonly kind: "guest" | "room";
  readonly excludeRoomId?: string;
  readonly query: ReturnType<typeof import("./models").parseSelection>;
  readonly href: (q: Selection) => string;
}) {
  const returnTo = href(query);
  const search = { page: query.page, limit: query.limit, name: query.name };
  const guests =
    kind === "guest"
      ? await readAdminApi({
          operationId: "OPC-01",
          query: { ...search, type: "guest" },
          responseSchema: customerListSchema,
          returnTo,
        })
      : null;
  const rooms =
    kind === "room"
      ? await readAdminApi({
          operationId: "OPR-01",
          query: search,
          responseSchema: roomListSchema,
          returnTo,
        })
      : null;
  const data = guests ?? rooms!;
  if (query.page > Math.max(1, data.totalPages))
    redirect(href({ ...query, page: Math.max(1, data.totalPages) }));
  const selected = (id: string) =>
    href({
      guestId: kind === "guest" ? id : query.guestId,
      roomId: kind === "room" ? id : query.roomId,
    });
  const path = href({}).split("?")[0];
  return (
    <div className="grid gap-4">
      <h2 className="text-section font-semibold">
        {kind === "guest" ? "계약할 게스트 선택" : "계약할 운영 방 선택"}
      </h2>
      <p>게스트와 방 선택을 마친 뒤 계약 조건을 입력합니다.</p>
      <form action={path} className="flex flex-wrap items-end gap-3">
        {query.guestId && (
          <input type="hidden" name="guestId" value={query.guestId} />
        )}
        {query.roomId && (
          <input type="hidden" name="roomId" value={query.roomId} />
        )}
        <Input
          id="contract-picker-name"
          label={kind === "guest" ? "게스트 이름 검색" : "방·호스트 이름 검색"}
          name="name"
          defaultValue={query.name}
          maxLength={100}
        />
        <Button type="submit">검색</Button>
        <Link
          className={linkClass}
          href={href({ guestId: query.guestId, roomId: query.roomId })}
        >
          검색 초기화
        </Link>
      </form>
      <DataTable
        caption={kind === "guest" ? "계약 게스트 선택" : "계약 운영 방 선택"}
        columns={
          kind === "guest"
            ? [
                { key: "name", label: "게스트" },
                { key: "phone", label: "연락처" },
                { key: "select", label: "선택" },
              ]
            : [
                { key: "name", label: "방" },
                { key: "host", label: "호스트" },
                { key: "amount", label: "월세" },
                { key: "hold", label: "일정·관리" },
                { key: "select", label: "선택" },
              ]
        }
        rows={
          guests
            ? guests.items
                .filter((g) => g.type === "guest")
                .map((g) => ({
                  key: g.id,
                  cells: [
                    g.name,
                    g.phone,
                    <Link
                      key="choose"
                      className={linkClass}
                      href={selected(g.id)}
                    >
                      이 게스트 선택
                    </Link>,
                  ],
                }))
            : rooms!.items.map((r) => ({
                key: r.id,
                cells: [
                  r.name,
                  r.host.name,
                  money(r.monthlyRentKrw),
                  `${r.scheduleHold.active ? "일정 보류" : "별도 일정 보류 없음"}${r.underMaintenance ? " · 관리 필요" : ""}`,
                  r.id === excludeRoomId ? (
                    <span key="current">이전 계약의 방 · 이동 대상 제외</span>
                  ) : r.scheduleHold.active ? (
                    <span key="hold">보류 확인 필요</span>
                  ) : (
                    <Link
                      key="choose"
                      className={linkClass}
                      href={selected(r.id)}
                    >
                      이 방 선택
                    </Link>
                  ),
                ],
              }))
        }
      />
      <PageLinks
        page={data.page}
        totalPages={data.totalPages}
        href={(page) => href({ ...query, page })}
      />
    </div>
  );
}
