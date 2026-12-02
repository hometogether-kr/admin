import type { ReactNode } from "react";

import { DefinitionList } from "@/components/ui/definition-list";
import {
  formatRoomIntakeDateTime,
  formatRoomIntakePrice,
  ROOM_INTAKE_FACILITY_LABELS,
  ROOM_INTAKE_OPTION_LABELS,
} from "./presentation";
import type { RoomIntakeDetail } from "./schema";
import { RoomIntakeStatusForm } from "./status-form";

function DetailSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="grid content-start gap-3">
      <h2 className="text-body font-semibold text-ink-strong">{title}</h2>
      {children}
    </section>
  );
}

function IntakeTime({ value }: { readonly value: string }) {
  return <time dateTime={value}>{formatRoomIntakeDateTime(value)}</time>;
}

export function RoomIntakeDetailView({
  intake,
}: {
  readonly intake: RoomIntakeDetail;
}) {
  return (
    <div className="grid gap-6">
      <RoomIntakeStatusForm
        id={intake.id}
        status={intake.status}
        version={intake.version}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <DetailSection title="신청자">
          <DefinitionList
            items={[
              { label: "신청자 이름", value: intake.contact.name },
              {
                label: "연락처",
                value: (
                  <a
                    className="admin-focus text-brand underline-offset-4 hover:underline"
                    href={`tel:${intake.contact.phone}`}
                  >
                    {intake.contact.phone}
                  </a>
                ),
              },
              {
                label: "신청 구분",
                value:
                  intake.registrantRelationship === "owner"
                    ? "집주인 본인"
                    : "가족 대리",
              },
            ]}
          />
        </DetailSection>
        <DetailSection title="집과 제공 공간">
          <DefinitionList
            items={[
              { label: "지역", value: intake.location.areaName },
              { label: "아파트 이름", value: intake.location.apartmentName },
              {
                label: "집 전체 방",
                value: `${intake.household.totalRoomCount}개`,
              },
              {
                label: "현재 거주 인원",
                value: `${intake.household.residentCount}명`,
              },
              {
                label: "제공할 방",
                value: `${intake.guestSpace.offeredRoomCount}개`,
              },
              {
                label: "방 옵션",
                value: intake.guestSpace.options
                  .map((option) => ROOM_INTAKE_OPTION_LABELS[option])
                  .join(", "),
              },
            ]}
          />
        </DetailSection>
        <DetailSection title="시설 이용과 이용료">
          <DefinitionList
            items={[
              {
                label: "주방",
                value:
                  ROOM_INTAKE_FACILITY_LABELS[intake.facilities.kitchenUsage],
              },
              {
                label: "세탁기",
                value:
                  ROOM_INTAKE_FACILITY_LABELS[
                    intake.facilities.washingMachineUsage
                  ],
              },
              {
                label: "화장실",
                value:
                  intake.facilities.bathroomUsage === "private"
                    ? "전용"
                    : "공용",
              },
              {
                label: "방 1개 월세",
                value: formatRoomIntakePrice(intake.pricing.monthlyRent),
              },
              {
                label: "보증금",
                value: formatRoomIntakePrice(intake.pricing.deposit),
              },
              {
                label: "관리비",
                value: formatRoomIntakePrice(intake.pricing.maintenanceFee),
              },
            ]}
          />
        </DetailSection>
        <DetailSection title="접수 기록">
          <DefinitionList
            items={[
              {
                label: "접수 시각",
                value: <IntakeTime value={intake.createdAt} />,
              },
              {
                label: "마지막 갱신",
                value: <IntakeTime value={intake.updatedAt} />,
              },
              { label: "접수 경로", value: "간편 매물 등록 웹" },
              { label: "접수 양식 버전", value: intake.formVersion },
              { label: "개인정보 수집·이용", value: "동의" },
              { label: "동의 문구 버전", value: intake.privacyConsent.version },
              {
                label: "동의 시각",
                value: <IntakeTime value={intake.privacyConsent.agreedAt} />,
              },
            ]}
          />
        </DetailSection>
      </div>
    </div>
  );
}
