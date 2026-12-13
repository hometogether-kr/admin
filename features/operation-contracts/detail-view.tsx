import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { DefinitionList } from "@/components/ui/definition-list";
import { Alert } from "@/components/ui/alert";
import { Section, DataTable, linkClass } from "@/features/operation/ui";
import { customerHref, roomHref } from "@/features/operation/query-state";
import { applicationHref } from "@/features/operation-applications/models";
import {
  contractStates,
  lifecycleLabels,
  label,
  money,
  dateTime,
} from "@/features/operation/presentation";
import {
  contractHref,
  contractNewHref,
} from "@/features/operation-contracts/models";
import type { OfflineContractDetail } from "@/lib/api/operation-schemas";
import { houseStructureLabels } from "./terms";
import { successorHref } from "./successor-models";
export function ContractDetails({
  contract: c,
}: {
  readonly contract: OfflineContractDetail;
}) {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="오프라인 계약 상세"
        description="계약 결과와 확보 일정·거주·변경 이력을 확인합니다."
        actions={
          <div className="flex flex-wrap gap-3">
            <Link className={linkClass} href={contractNewHref()}>
              새 계약 등록
            </Link>
            {c.state !== "cancelled" && c.guest && c.operatingRoom && (
              <>
                <Link className={linkClass} href={successorHref(c.id, "renew")}>
                  같은 방 재계약
                </Link>
                <Link className={linkClass} href={successorHref(c.id, "move")}>
                  다른 방으로 이동
                </Link>
              </>
            )}
          </div>
        }
      />
      {c.periodReviewHold && (
        <Alert variant="warning">
          검토 보류 계약입니다. 방 일정 확인이 필요합니다.
        </Alert>
      )}
      <DefinitionList
        items={[
          { label: "계약 ID", value: c.id },
          {
            label: "상태",
            value: `${label(c.state, contractStates)} · ${label(c.lifecycle, lifecycleLabels)}`,
          },
          {
            label: "게스트",
            value: c.guest ? (
              <Link className={linkClass} href={customerHref(c.guest.id)}>
                {c.guest.name}
              </Link>
            ) : (
              "미확인"
            ),
          },
          {
            label: "운영 방",
            value: c.operatingRoom ? (
              <Link className={linkClass} href={roomHref(c.operatingRoom.id)}>
                {c.operatingRoom.name}
              </Link>
            ) : (
              "미확인"
            ),
          },
          {
            label: "계약 호스트",
            value: c.host ? (
              <Link className={linkClass} href={customerHref(c.host.id)}>
                {c.host.name}
              </Link>
            ) : (
              "미확인"
            ),
          },
          {
            label: "계약 기간",
            value: `${c.startDate} ~ ${c.plannedEndDate} (마지막 날 포함${c.durationMonths ? `, ${c.durationMonths}개월` : ""})`,
          },
          { label: "계약 체결일", value: c.signedOn ?? "미입력" },
          {
            label: "계약서 건물 구조",
            value: c.houseStructure
              ? houseStructureLabels[c.houseStructure]
              : "미입력",
          },
          { label: "실제 퇴실일", value: c.actualEndDate ?? "미확인" },
          { label: "확보 종료일", value: c.holdEndDate },
          {
            label: "퇴실 확인일",
            value: c.exitConfirmedAt ? dateTime(c.exitConfirmedAt) : "미확인",
          },
          { label: "월세", value: money(c.monthlyRentKrw) },
          { label: "관리비", value: money(c.managementFeeKrw) },
          { label: "퇴실비", value: money(c.exitFeeKrw) },
          { label: "보증금", value: money(c.depositKrw) },
          { label: "상태 사유", value: c.statusReason ?? "없음" },
          {
            label: "이전 계약",
            value: c.previousContractId ? (
              <Link
                className={linkClass}
                href={contractHref(c.previousContractId)}
              >
                이전 계약 확인
              </Link>
            ) : (
              "없음"
            ),
          },
          {
            label: "연결 신청",
            value: c.application ? (
              <Link
                className={linkClass}
                href={applicationHref(c.application.id)}
              >
                {dateTime(c.application.submittedAt)} 접수 신청
              </Link>
            ) : (
              "직접 등록 또는 미연결"
            ),
          },
        ]}
      />
      <Section title="거주 이력">
        <DataTable
          caption="계약 거주 이력"
          columns={[
            { key: "room", label: "방" },
            { key: "start", label: "입주일" },
            { key: "end", label: "실제 퇴실일" },
            { key: "reason", label: "종료 사유" },
          ]}
          rows={c.residenceRecords.map((r) => ({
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
      <Section title="변경 이력">
        <DataTable
          caption="계약 변경 이력"
          columns={[
            { key: "action", label: "작업" },
            { key: "actor", label: "작업 구분" },
            { key: "date", label: "처리일" },
          ]}
          rows={c.history.map((h, i) => ({
            key: `${h.createdAt}:${i}`,
            cells: [
              (
                {
                  admin_create: "계약 등록",
                  admin_update: "계약 정정",
                  admin_cancel: "입주 전 취소",
                  admin_end: "정상 종료",
                  admin_early_exit: "중도 퇴실",
                  admin_release_review_hold: "검토 보류 해제",
                } as Record<string, string>
              )[h.action] ?? "기타 변경",
              (
                {
                  admin: "관리자",
                  integration: "연동",
                  import: "이관",
                  system: "시스템",
                } as const
              )[h.actorType],
              dateTime(h.createdAt),
            ],
          }))}
        />
      </Section>
    </div>
  );
}
