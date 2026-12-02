import assert from "node:assert/strict";
import { test } from "node:test";

import { adminApiFailureResult, AdminApiError } from "@/lib/api/errors";
import { ADMIN_OPERATIONS } from "@/lib/api/operations";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { parseRoomIntakeListQuery, roomIntakeListHref } from "./query-state";
import {
  roomIntakeDetailSchema,
  roomIntakeListSchema,
  roomIntakeStatusInputSchema,
} from "./schema";

const id = "9f3dd07e-dee1-41b3-81b4-a1e66b9f08a9";
const createdAt = "2026-11-26T01:00:00.000Z";
const updatedAt = "2026-11-26T02:00:00.000Z";

test("간편 접수 경로는 상담 메뉴 권한과 안전한 로그인 복귀 경로를 사용한다", () => {
  const operations = ADMIN_OPERATIONS.filter(({ path }) =>
    path.startsWith("/admin/room-intakes"),
  );
  assert.deepEqual(
    operations.map(({ domain, roles, method, path, body, successStatus }) => ({
      domain,
      roles,
      method,
      path,
      body,
      successStatus,
    })),
    [
      {
        domain: "hostConsultations",
        roles: ["cs", "super"],
        method: "GET",
        path: "/admin/room-intakes",
        body: [],
        successStatus: 200,
      },
      {
        domain: "hostConsultations",
        roles: ["cs", "super"],
        method: "GET",
        path: "/admin/room-intakes/{id}",
        body: [],
        successStatus: 200,
      },
      {
        domain: "hostConsultations",
        roles: ["cs", "super"],
        method: "PATCH",
        path: "/admin/room-intakes/{id}/status",
        body: ["status", "expectedVersion"],
        successStatus: 200,
      },
    ],
  );
  const list = "/host-consultations/room-intakes?status=closed&page=2&limit=50";
  const detail = `/host-consultations/room-intakes/${id}`;
  assert.equal(normalizeReturnTo(list), list);
  assert.equal(normalizeReturnTo(detail), detail);
  assert.equal(normalizeReturnTo(detail + "?status=closed"), "/");
  assert.equal(
    normalizeReturnTo("/host-consultations/room-intakes?regionType=subway"),
    "/",
  );
  assert.equal(
    normalizeReturnTo(`/host-consultations/room-intakes%2F${id}`),
    "/",
  );
});

test("간편 접수 목록은 유효한 상태와 최대 50건의 페이지 크기만 전달한다", () => {
  const query = parseRoomIntakeListQuery({
    page: "2",
    limit: "50",
    status: "contacted",
    extra: "ignored",
  });
  assert.deepEqual(query, { page: 2, limit: 50, status: "contacted" });
  assert.equal(
    roomIntakeListHref(query, 3),
    "/host-consultations/room-intakes?page=3&limit=50&status=contacted",
  );
  assert.deepEqual(
    parseRoomIntakeListQuery({
      page: ["1", "2"],
      limit: "51",
      status: "unknown",
    }),
    {
      page: 1,
      limit: 20,
      status: undefined,
    },
  );
});

test("응답 검증은 거주 인원 0과 세 가지 금액 상태를 구분한다", () => {
  const base = {
    id,
    createdAt,
    updatedAt,
    status: "pending",
    version: 1,
  };
  const detail = {
    ...base,
    formVersion: "room_intake_v1",
    registrantRelationship: "familyProxy",
    location: { areaName: "공릉동", apartmentName: "예시아파트" },
    household: { totalRoomCount: 3, residentCount: 0 },
    guestSpace: { offeredRoomCount: 1, options: ["none"] },
    facilities: {
      kitchenUsage: "available",
      washingMachineUsage: "negotiable",
      bathroomUsage: "shared",
    },
    pricing: {
      monthlyRent: { kind: "amount", amountKrw: 450000 },
      deposit: { kind: "none" },
      maintenanceFee: { kind: "undecided" },
    },
    contact: { name: "김예시", phone: "+821012345678" },
    privacyConsent: {
      agreed: true,
      version: "room_intake_privacy_v1",
      agreedAt: createdAt,
    },
    source: "room_register_web",
  };
  assert.deepEqual(roomIntakeDetailSchema.parse(detail), detail);
  assert.equal(
    roomIntakeDetailSchema.safeParse({
      ...detail,
      requestFingerprint: "secret",
    }).success,
    false,
  );
  assert.equal(
    roomIntakeDetailSchema.safeParse({
      ...detail,
      pricing: { ...detail.pricing, deposit: { kind: "none", amountKrw: 0 } },
    }).success,
    false,
  );
  const list = {
    items: [
      {
        ...base,
        contactName: "김예시",
        contactPhone: "+821012345678",
        areaName: "공릉동",
        apartmentName: "예시아파트",
        offeredRoomCount: 1,
        monthlyRent: { kind: "undecided" },
      },
    ],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
  };
  assert.deepEqual(roomIntakeListSchema.parse(list), list);
  assert.equal(
    roomIntakeListSchema.safeParse({ ...list, limit: 51 }).success,
    false,
  );
});

test("상태 변경은 정수 버전을 전달하고 충돌 시 최신 상태를 안내한다", () => {
  assert.deepEqual(
    roomIntakeStatusInputSchema.parse({
      id,
      status: "closed",
      expectedVersion: "3",
    }),
    { id, status: "closed", expectedVersion: 3 },
  );
  for (const expectedVersion of ["", "0", "1.5", "1e2", "2147483648", null]) {
    assert.equal(
      roomIntakeStatusInputSchema.safeParse({
        id,
        status: "closed",
        expectedVersion,
      }).success,
      false,
    );
  }
  const result = adminApiFailureResult(
    new AdminApiError({
      kind: "http",
      operationId: "RIN-03",
      status: 409,
      code: "ROOM_INTAKE_VERSION_CONFLICT",
    }),
  );
  assert.deepEqual(result, {
    kind: "error",
    message:
      "상태를 저장하지 못했습니다. 최신 상담 상태를 확인한 뒤 다시 시도해 주세요.",
  });
});
