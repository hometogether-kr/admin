import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { DefinitionList } from "@/components/ui/definition-list";
import { AdminApiError } from "@/lib/api/errors";
import { readCustomer } from "@/features/operation/queries";
import {
  customerHref,
  roomHref,
  CUSTOMER_PATH,
  ROOM_PATH,
} from "@/features/operation/query-state";
import { idSchema } from "@/features/operation/schemas";
import {
  customerStatuses,
  contractStates,
  lifecycleLabels,
  linkStatuses,
  dateTime,
  label,
  money,
} from "@/features/operation/presentation";
import { Section, DataTable, linkClass } from "@/features/operation/ui";
import { applicationHref } from "@/features/operation-applications/models";
import {
  contractHref,
  contractNewHref,
} from "@/features/operation-contracts/models";
export default async function CustomerDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  if (id !== id.toLowerCase()) redirect(customerHref(id));
  let customer;
  try {
    customer = await readCustomer(id);
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  }
  return (
    <div className="grid gap-6">
      <PageHeader
        title={customer.name}
        eyebrow={
          <Link className={linkClass} href={CUSTOMER_PATH}>
            운영 고객 목록
          </Link>
        }
        actions={
          customer.type === "host" ? (
            <Link
              className={linkClass}
              href={`${ROOM_PATH}/new?hostId=${customer.id}`}
            >
              이 호스트의 방 등록
            </Link>
          ) : (
            <Link
              className={linkClass}
              href={contractNewHref({ guestId: customer.id })}
            >
              이 게스트 계약 등록
            </Link>
          )
        }
      />
      <DefinitionList
        items={[
          {
            label: "유형",
            value: customer.type === "host" ? "호스트" : "게스트",
          },
          { label: "연락처", value: customer.phone },
          {
            label: "성별",
            value:
              customer.gender === "female"
                ? "여성"
                : customer.gender === "male"
                  ? "남성"
                  : customer.gender === "couple"
                    ? "부부·커플"
                    : "미확인",
          },
          { label: "상태", value: label(customer.status, customerStatuses) },
          ...(customer.type === "host"
            ? [{ label: "주소", value: customer.address ?? "미입력" }]
            : []),
          {
            label: "이탈일·사유",
            value:
              [customer.churnDate, customer.churnReason]
                .filter(Boolean)
                .join(" · ") || "없음",
          },
        ]}
      />
      {customer.type === "host" && (
        <Section title="운영 방">
          <DataTable
            caption="호스트 운영 방"
            columns={[
              { key: "name", label: "방" },
              { key: "link", label: "연결 상태" },
            ]}
            rows={customer.rooms.map((r) => ({
              key: r.id,
              cells: [
                <Link key="room" className={linkClass} href={roomHref(r.id)}>
                  {r.name}
                </Link>,
                linkStatuses[r.linkStatus],
              ],
            }))}
          />
        </Section>
      )}
      <Section title="계약 이력">
        <DataTable
          caption="운영 계약 이력"
          columns={[
            { key: "room", label: "방" },
            { key: "guest", label: "게스트" },
            { key: "period", label: "계약 기간" },
            { key: "status", label: "상태" },
            { key: "rent", label: "월세" },
          ]}
          rows={customer.contracts.map((c) => ({
            key: c.id,
            cells: [
              <Link
                key="room"
                className={linkClass}
                href={roomHref(c.operatingRoom.id)}
              >
                {c.operatingRoom.name}
              </Link>,
              c.guest.name ?? "미확인",
              <Link
                key="contract"
                className={linkClass}
                href={contractHref(c.id)}
              >
                {c.startDate} ~ {c.plannedEndDate}
              </Link>,
              `${label(c.state, contractStates)} · ${label(c.lifecycle, lifecycleLabels)}`,
              money(c.monthlyRentKrw),
            ],
          }))}
        />
      </Section>
      <Section title="거주 이력">
        <DataTable
          caption="운영 거주 이력"
          columns={[
            { key: "room", label: "방" },
            { key: "start", label: "입주일" },
            { key: "end", label: "실제 퇴실일" },
            { key: "reason", label: "종료 사유" },
          ]}
          rows={customer.residenceRecords.map((r) => ({
            key: r.id,
            cells: [
              r.roomName ?? "미확인",
              r.startDate ?? "미확인",
              r.actualEndDate ?? "미확인",
              r.endReason ?? r.endType ?? "없음",
            ],
          }))}
        />
      </Section>
      {customer.type === "guest" && (
        <Section title="입주신청 이력">
          <DataTable
            caption="입주신청 이력"
            columns={[
              { key: "date", label: "접수일" },
              { key: "state", label: "상태" },
              { key: "reason", label: "이탈 사유" },
            ]}
            rows={customer.applications.map((a) => ({
              key: a.id,
              cells: [
                <Link
                  key="application"
                  className={linkClass}
                  href={applicationHref(a.id)}
                >
                  {dateTime(a.submittedAt)}
                </Link>,
                label(a.processingStatus, contractStates),
                a.closedReason ?? "없음",
              ],
            }))}
          />
        </Section>
      )}
    </div>
  );
}
