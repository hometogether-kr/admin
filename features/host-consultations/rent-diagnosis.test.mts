import assert from "node:assert/strict";
import test from "node:test";
import { hostConsultationSchema, hostConsultationListSchema } from "./schema";
import {
  hostConsultationAnswerItems,
  hostConsultationRegionTypeLabel,
} from "./presentation";

const legacy = {
  id: "30000000-0000-4000-8000-000000000001",
  userId: null,
  regionType: "custom_subway",
  regionId: null,
  regionName: "공릉역",
  customUniversityName: null,
  customSubwayName: "공릉역",
  roomCount: 2,
  hasAirConditioner: false,
  housingType: "owned",
  phone: "010-1234-5678",
  normalizedPhone: "+821012345678",
  privacyConsentAgreed: true,
  privacyConsentAgreedAt: "2026-12-16T00:00:00.000Z",
  privacyConsentVersion: "host_consultation_v1",
  source: "host_income_calculator",
  status: "pending",
  createdAt: "2026-12-16T00:00:00.000Z",
  updatedAt: "2026-12-16T00:00:00.000Z",
};
const newFields = {
  buildingType: null,
  livingArrangement: null,
  bathroomCount: null,
  deskStatus: null,
  airConditionerStatus: null,
  bedStatus: null,
};
const v1 = { ...legacy, formVersion: "v1", ...newFields };
const v2 = {
  ...legacy,
  ...newFields,
  formVersion: "v2",
  regionType: "custom",
  regionName: "공릉역 근처",
  customSubwayName: null,
  roomCount: null,
  hasAirConditioner: null,
  housingType: null,
  buildingType: "villa",
  livingArrangement: "with_family",
  bathroomCount: "two_or_more",
  deskStatus: "planned",
  airConditionerStatus: "available",
  bedStatus: "unavailable",
};

test("이전 API와 새 API의 v1을 함께 수용하며 기본 버전을 부여한다", () => {
  assert.equal(hostConsultationSchema.parse(legacy).formVersion, "v1");
  assert.equal(hostConsultationSchema.parse(v1).formVersion, "v1");
  const explicitOld = hostConsultationSchema.parse({
    ...legacy,
    formVersion: "v1",
  });
  assert.equal(explicitOld.roomCount, 2);
});
test("새 API의 v1/v2 혼합 목록과 상세를 검증한다", () => {
  const result = hostConsultationListSchema.parse({
    items: [legacy, v1, v2],
    total: 3,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  assert.deepEqual(
    result.items.map((x) => x.formVersion),
    ["v1", "v1", "v2"],
  );
  const parsed = hostConsultationSchema.parse(v2);
  assert.equal(parsed.roomCount, null);
  assert.equal(parsed.airConditionerStatus, "available");
  assert.equal(hostConsultationRegionTypeLabel(parsed.regionType), "자유 입력");
});
test("v2 필수 값 누락과 잘못된 enum/버전 혼합은 차단한다", () => {
  const { deskStatus: ignored, ...missing } = v2;
  void ignored;
  for (const bad of [
    missing,
    { ...v2, bedStatus: "unknown" },
    { ...v2, formVersion: "v1" },
    { ...v2, formVersion: "v3" },
    { ...v2, roomCount: 2 },
    { ...v2, regionType: "subway" },
    { ...v1, roomCount: null },
    { ...v1, buildingType: "villa" },
    { ...v1, surprise: "unexpected" },
  ]) {
    assert.equal(hostConsultationSchema.safeParse(bad).success, false);
  }
});
test("기존 에어컨 false는 없음으로, v2 장비 상태는 세 단계로 표시한다", () => {
  assert.deepEqual(
    hostConsultationAnswerItems(hostConsultationSchema.parse(legacy)),
    [
      { label: "방 개수", value: "2개" },
      { label: "에어컨", value: "없음" },
      { label: "주택 형태", value: "자가" },
    ],
  );
  assert.deepEqual(
    hostConsultationAnswerItems(hostConsultationSchema.parse(v2)),
    [
      { label: "건물 종류", value: "빌라" },
      { label: "거주 형태", value: "가족과 거주" },
      { label: "화장실 개수", value: "2개 이상" },
      { label: "책상", value: "구매 예정" },
      { label: "에어컨", value: "있음" },
      { label: "침대", value: "없음" },
    ],
  );
});
