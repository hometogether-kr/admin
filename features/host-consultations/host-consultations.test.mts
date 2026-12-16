import assert from "node:assert/strict";
import test from "node:test";

import {
  hostConsultationCanonicalPage,
  hostConsultationListHref,
  parseHostConsultationListQuery,
} from "./query-state";
import {
  consultationAnswers,
  hostConsultationHousingTypeLabel,
  hostConsultationRegionTypeLabel,
  hostConsultationStatusMeta,
} from "./presentation";
import { hostConsultationListSchema, hostConsultationSchema } from "./schema";

test("목록 쿼리는 허용된 필터와 페이지 값을 보존한다", () => {
  const query = parseHostConsultationListQuery({
    housingType: "leased_or_rented",
    limit: "50",
    page: "3",
    regionType: "custom_university",
    status: "contacted",
  });

  assert.deepEqual(query, {
    housingType: "leased_or_rented",
    limit: 50,
    page: 3,
    regionType: "custom_university",
    status: "contacted",
  });
  assert.equal(
    hostConsultationListHref(query, 2),
    "/host-consultations?page=2&limit=50&regionType=custom_university&housingType=leased_or_rented&status=contacted",
  );
});

test("잘못된 목록 쿼리는 안전한 기본값으로 정규화한다", () => {
  assert.deepEqual(
    parseHostConsultationListQuery({
      limit: "101",
      page: "0",
      regionType: "invalid",
      status: ["pending", "closed"],
    }),
    {
      housingType: undefined,
      limit: 20,
      page: 1,
      regionType: undefined,
      status: undefined,
    },
  );
});

test("요청 페이지가 마지막 페이지를 넘으면 마지막 유효 페이지로 보정한다", () => {
  assert.equal(hostConsultationCanonicalPage(999, 2), 2);
  assert.equal(hostConsultationCanonicalPage(2, 2), 2);
  assert.equal(hostConsultationCanonicalPage(1, 0), 1);
});

test("상담 코드값은 관리자 화면용 한글 라벨로 표시한다", () => {
  assert.equal(hostConsultationRegionTypeLabel("subway"), "지하철역");
  assert.equal(hostConsultationHousingTypeLabel("owned"), "자가");
  assert.deepEqual(hostConsultationStatusMeta("pending"), {
    label: "접수 대기",
    variant: "warning",
  });
});

const original = {
  id: "30000000-0000-4000-8000-000000000001",
  userId: null,
  regionType: "custom_subway",
  regionId: null,
  regionName: "경춘선숲길역",
  customUniversityName: null,
  customSubwayName: "경춘선숲길역",
  roomCount: 2,
  hasAirConditioner: true,
  housingType: "owned",
  phone: "010-1234-5678",
  normalizedPhone: "+821012345678",
  privacyConsentAgreed: true,
  privacyConsentAgreedAt: "2026-09-30T06:00:00.000Z",
  privacyConsentVersion: "host_consultation_v1",
  source: "host_income_calculator",
  status: "pending",
  createdAt: "2026-09-30T06:00:00.000Z",
  updatedAt: "2026-09-30T06:00:00.000Z",
};

test("기타 지하철역이 포함된 최신 상담 목록 응답을 허용한다", () => {
  const response = hostConsultationListSchema.parse({
    items: [original],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  assert.equal(response.items[0]?.customSubwayName, "경춘선숲길역");
  assert.equal(
    hostConsultationRegionTypeLabel(response.items[0]!.regionType),
    "지하철역 직접 입력",
  );
});

const diagnosis = {
  ...original,
  id: "30000000-0000-4000-8000-000000000002",
  formVersion: "v2",
  regionType: "custom",
  regionName: "공릉역 근처",
  customSubwayName: null,
  roomCount: null,
  housingType: null,
  hasAirConditioner: null,
  buildingType: "villa",
  livingArrangement: "with_family",
  bathroomCount: "two_or_more",
  deskStatus: "planned",
  airConditionerStatus: "available",
  bedStatus: "unavailable",
  privacyConsentVersion: "host_consultation_v2",
};

test("한 목록에서 API 순서와 신청자가 답한 항목을 유지한다", () => {
  const migrated = {
    ...original,
    formVersion: "v1",
    roomCount: 3,
    hasAirConditioner: false,
    buildingType: null,
    livingArrangement: null,
    bathroomCount: null,
    deskStatus: null,
    airConditionerStatus: null,
    bedStatus: null,
  };
  const { items } = hostConsultationListSchema.parse({
    items: [diagnosis, migrated],
    total: 2,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  assert.deepEqual(
    items.map((item) => item.regionName),
    ["공릉역 근처", "경춘선숲길역"],
  );
  assert.deepEqual(consultationAnswers(items[0]!), {
    house: [
      { label: "건물 종류", value: "빌라" },
      { label: "거주 형태", value: "가족과 거주" },
      { label: "화장실", value: "2개 이상" },
    ],
    equipment: [
      { label: "책상", value: "구매 예정" },
      { label: "에어컨", value: "있음" },
      { label: "침대", value: "없음" },
    ],
  });
  assert.deepEqual(consultationAnswers(items[1]!), {
    house: [
      { label: "주택 형태", value: "자가" },
      { label: "방 개수", value: "3개 이상" },
    ],
    equipment: [{ label: "에어컨", value: "없음" }],
  });
});

test("월세 진단 필수 답변 누락과 서로 다른 양식의 혼합을 거부한다", () => {
  for (const patch of [
    { deskStatus: null },
    { bedStatus: "unknown" },
    { roomCount: 1 },
    { formVersion: undefined },
  ]) {
    assert.equal(
      hostConsultationSchema.safeParse({ ...diagnosis, ...patch }).success,
      false,
    );
  }
});

test("직접 입력한 위치 필터를 페이지 이동 시 유지한다", () => {
  const query = parseHostConsultationListQuery({ regionType: "custom" });
  assert.equal(
    hostConsultationListHref(query, 2),
    "/host-consultations?page=2&limit=20&regionType=custom",
  );
});
