import assert from "node:assert/strict";
import { test } from "node:test";
import { AdminApiError, adminApiFailureResult } from "@/lib/api/errors";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { roleCanAccessMenu } from "@/lib/auth/roles";
import {
  customerInputSchema,
  roomInputSchema,
  linkInputSchema,
  scheduleQuerySchema,
} from "./schemas";
import {
  parseCustomerQuery,
  parseRoomQuery,
  customerListHref,
} from "./query-state";

const id = "00000000-0000-4000-8000-000000000001";
test("운영 메뉴는 super만 접근하고 한글 검색·일정의 안전한 복귀 경로를 보존한다", () => {
  assert.equal(roleCanAccessMenu("super", "operation"), true);
  for (const role of ["room", "reservation", "payment", "cs"] as const)
    assert.equal(roleCanAccessMenu(role, "operation"), false);
  const href = customerListHref({
    page: 2,
    limit: 20,
    name: "김 학생",
    type: "guest",
  });
  assert.equal(normalizeReturnTo(href), href);
  assert.equal(
    normalizeReturnTo(
      `/operation/rooms/${id}?from=2026-12-01&includeEnded=false`,
    ),
    `/operation/rooms/${id}?from=2026-12-01&includeEnded=false`,
  );
});
test("목록 쿼리는 페이지·검색을 제한하고 false를 유지한다", () => {
  assert.deepEqual(
    parseCustomerQuery({
      page: "0",
      limit: "101",
      name: " 김학생 ",
      phone: "010-0000",
    }),
    { page: 1, limit: 20, name: "김학생", phone: "0100000" },
  );
  assert.deepEqual(
    parseRoomQuery({ scheduleHold: "false", linkStatus: "review" }),
    { page: 1, limit: 20, scheduleHold: false, linkStatus: "review" },
  );
});
test("게스트 주소·커플은 거절하고 호스트 주소·공백·성별 미확인을 정규화한다", () => {
  const base = {
    type: "guest",
    name: " 학생 ",
    phone: "01000000000",
    gender: "",
    address: "",
  };
  assert.deepEqual(customerInputSchema.parse(base), {
    type: "guest",
    name: "학생",
    phone: "01000000000",
    gender: null,
    address: null,
  });
  assert.equal(
    customerInputSchema.safeParse({ ...base, address: "서울" }).success,
    false,
  );
  assert.equal(
    customerInputSchema.safeParse({ ...base, gender: "couple" }).success,
    false,
  );
  assert.equal(
    customerInputSchema.parse({
      ...base,
      type: "host",
      gender: "couple",
      address: " 서울 ",
    }).address,
    "서울",
  );
});
test("금액 공란은 null, 0은 0으로 두고 음수·과대·숫자 아닌 값은 거절한다", () => {
  const base = {
    hostId: id,
    name: "101호",
    monthlyRentKrw: "0",
    managementFeeKrw: "",
    exitFeeKrw: "",
    depositKrw: "",
    depositAuto: "true",
    hostAddress: "",
  };
  assert.equal(roomInputSchema.parse(base).monthlyRentKrw, 0);
  assert.equal(roomInputSchema.parse(base).managementFeeKrw, null);
  for (const value of ["-1", "1e3", "1000000001", "abc"])
    assert.equal(
      roomInputSchema.safeParse({ ...base, monthlyRentKrw: value }).success,
      false,
    );
});
test("연결 입력과 일정 필터는 UUID·실제 날짜·순서·버전을 검증한다", () => {
  assert.deepEqual(
    linkInputSchema.parse({
      id,
      action: "unlink",
      expectedVersion: "2",
      siteRoomId: "",
    }),
    { id, action: "unlink", expectedVersion: 2 },
  );
  assert.equal(
    linkInputSchema.safeParse({
      id,
      action: "confirm",
      expectedVersion: "1",
      siteRoomId: "bad",
    }).success,
    false,
  );
  assert.equal(
    scheduleQuerySchema.safeParse({ from: "2026-02-30", includeEnded: true })
      .success,
    false,
  );
  assert.equal(
    scheduleQuerySchema.safeParse({
      from: "2027-02-01",
      to: "2027-01-01",
      includeEnded: true,
    }).success,
    false,
  );
});

import { roomLinkState } from "./link-state";
import { room } from "../operation-api/test-fixtures";
import { operatingRoomSchema } from "@/lib/api/operation-schemas";
import { scheduleSchema } from "./schemas";
for (const bad of [
  "//evil.example/operation/rooms",
  "/operation/rooms/../customers",
  "/operation%2Frooms",
  "/operation/rooms?name=%0Aevil",
  "/operation/customers?name=a&name=b",
  "/operation/customers?redirect=https%3A%2F%2Fevil.example",
  `/operation/rooms/${id}?from=2026-02-30`,
  `/operation/customers/${id}?name=a`,
  "/operation/rooms?limit=101",
  "/operation/rooms/new?type=guest",
  "/operation/rooms?hostId=bad",
  "/operation/rooms?name=%ZZ",
])
  test(`잘못된 운영 복귀 경로를 거절한다: ${bad}`, () =>
    assert.equal(normalizeReturnTo(bad), "/"));

test("보류·미확인 입주 가능일과 온라인·오프라인 확보 종료일을 그대로 보존한다", () => {
  const parsed = scheduleSchema.parse({
    operatingRoom: room,
    siteRoom: null,
    moveInAvailability: { state: "unknown", date: null },
    entries: [
      {
        source: "offline",
        id,
        state: "confirmed",
        lifecycle: "residing",
        startDate: "2026-12-01",
        plannedEndDate: "2026-12-31",
        actualEndDate: "2026-12-05",
        holdEndDate: "2026-12-05",
        periodReviewHold: true,
        guest: { id, name: "테스트" },
        monthlyRentKrw: 0,
      },
    ],
  });
  assert.deepEqual(parsed.moveInAvailability, { state: "unknown", date: null });
  assert.equal(parsed.entries[0].holdEndDate, "2026-12-05");
  assert.equal(parsed.entries[0].monthlyRentKrw, 0);
});
test("동시 연결 충돌은 같은 버전이어도 매번 최신 스냅샷 승인이 필요하다", () => {
  const initial = operatingRoomSchema.parse(room);
  const current = { ...initial, version: 4 };
  const result = {
    kind: "error" as const,
    message: "충돌",
    conflict: { target: "room" as const, current },
  };
  assert.equal(roomLinkState(initial, result, null).needsAcknowledgment, true);
  const accepted = { result, version: 4 };
  assert.equal(
    roomLinkState(initial, result, accepted).needsAcknowledgment,
    false,
  );
  assert.equal(
    roomLinkState(initial, { ...result }, accepted).needsAcknowledgment,
    true,
  );
  assert.equal(
    roomLinkState({ ...initial, version: 5 }, result, accepted)
      .needsAcknowledgment,
    true,
  );
  assert.equal(
    roomLinkState(
      { ...initial, scheduleHold: { active: true, reason: null } },
      { kind: "idle" },
      null,
    ).canConfirm,
    false,
  );
});

test("GET 검색 폼의 빈 필드·하이픈 연락처를 정규화해 로그인 복귀를 유지한다", () => {
  assert.equal(
    normalizeReturnTo(
      "/operation/customers?type=&name=&phone=010-0000&limit=20",
    ),
    "/operation/customers?phone=0100000&limit=20",
  );
  assert.equal(
    normalizeReturnTo(`/operation/rooms/${id}?from=&to=&includeEnded=false`),
    `/operation/rooms/${id}?includeEnded=false`,
  );
  assert.equal(
    normalizeReturnTo("/operation/rooms/new?name="),
    "/operation/rooms/new",
  );
  assert.equal(
    normalizeReturnTo("/operation/customers?name=&redirect=evil"),
    "/",
  );
});

test("알 수 없는 운영 오류 코드도 안전한 문자열 안내로 처리한다", () => {
  for (const code of ["__proto__", "constructor", "toString", "UNKNOWN_CODE"]) {
    const result = adminApiFailureResult(
      new AdminApiError({
        kind: "http",
        operationId: "OPR-05",
        status: 409,
        code,
      }),
    );
    assert.equal(typeof result.message, "string");
    assert.match(result.message, /충돌/);
  }
});
