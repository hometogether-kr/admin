import assert from "node:assert/strict";
import { test } from "node:test";
import { offlineContractDetailSchema } from "@/lib/api/operation-schemas";
import { contract, ID, OTHER_ID } from "../operation-api/test-fixtures";
import {
  kstToday,
  managementInputSchema,
  managementState,
  managementAmountBody,
} from "./management-models";
const c = offlineContractDetailSchema.parse({
  ...contract,
  startDate: "2026-11-01",
  plannedEndDate: "2026-12-05",
  holdEndDate: "2026-12-05",
});
const today = "2026-12-05";
test("오늘은 UTC가 아닌 한국 날짜의 자정 경계를 사용한다", () => {
  assert.equal(kstToday(new Date("2026-12-04T14:59:59Z")), "2026-12-04");
  assert.equal(kstToday(new Date("2026-12-04T15:00:00Z")), "2026-12-05");
});
test("수정은 기존 금액 생략·null·0을 구별하고 선택한 날짜만 보낸다", () => {
  assert.deepEqual(
    managementAmountBody({
      monthlyRentKrwMode: "keep",
      monthlyRentKrw: "999",
      managementFeeKrwMode: "none",
      exitFeeKrwMode: "custom",
      exitFeeKrw: "0",
    }),
    { managementFeeKrw: null, exitFeeKrw: 0 },
  );
  assert.deepEqual(
    managementInputSchema(today).parse({
      change: "update",
      id: ID,
      expectedVersion: "3",
      plannedEndDate: "2026-12-31",
      depositKrw: null,
    }),
    {
      change: "update",
      id: ID,
      expectedVersion: 3,
      plannedEndDate: "2026-12-31",
      depositKrw: null,
    },
  );
});
test("빈 수정·위조 필드·역순·실재하지 않는 날짜·금액·버전은 거절한다", () => {
  for (const patch of [
    {},
    { guestId: OTHER_ID },
    { startDate: "2026-12-06", plannedEndDate: "2026-12-05" },
    { startDate: "2027-02-29" },
    { depositKrw: -1 },
    { depositKrw: 1000000001 },
    { monthlyRentKrw: 0.5 },
    { expectedVersion: "0", monthlyRentKrw: 0 },
    { expectedVersion: "2147483648", monthlyRentKrw: 0 },
  ])
    assert.equal(
      managementInputSchema(today).safeParse({
        change: "update",
        id: ID,
        expectedVersion: "3",
        ...patch,
      }).success,
      false,
    );
  for (const input of [
    { exitFeeKrwMode: "default" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "1e3" },
  ])
    assert.throws(() => managementAmountBody(input));
});
test("취소·종료의 선택 사유 공란은 null, 중도 퇴실 사유는 필수다", () => {
  assert.deepEqual(
    managementInputSchema(today).parse({
      change: "cancel",
      id: ID,
      expectedVersion: "3",
      reason: "  ",
    }),
    { change: "cancel", id: ID, expectedVersion: 3, reason: null },
  );
  const ended = managementInputSchema(today).parse({
    change: "end",
    id: ID,
    expectedVersion: "3",
    reason: " 확인 ",
  });
  assert.equal(ended.change, "end");
  if (ended.change === "end") assert.equal(ended.reason, "확인");
  for (const reason of ["", "  ", "a".repeat(501)])
    assert.equal(
      managementInputSchema(today).safeParse({
        change: "earlyExit",
        id: ID,
        expectedVersion: "3",
        actualEndDate: today,
        reason,
      }).success,
      false,
    );
  assert.equal(
    managementInputSchema(today).safeParse({
      change: "earlyExit",
      id: ID,
      expectedVersion: "3",
      actualEndDate: today,
      reason: "a".repeat(500),
    }).success,
    true,
  );
});
test("정상 종료 날짜는 생략 가능하고 미래 퇴실일은 요청 전에 거절한다", () => {
  const parsed = managementInputSchema(today).parse({
    change: "end",
    id: ID,
    expectedVersion: "3",
  });
  assert.equal("actualEndDate" in parsed, false);
  for (const change of ["end", "earlyExit"])
    assert.equal(
      managementInputSchema(today).safeParse({
        change,
        id: ID,
        expectedVersion: "3",
        actualEndDate: "2026-12-06",
        reason: "확인",
      }).success,
      false,
    );
  assert.equal(
    managementInputSchema(today).safeParse({
      change: "release",
      id: ID,
      expectedVersion: "3",
      reason: "API 미사용",
    }).success,
    false,
  );
});
test("입주일 전 취소와 검토 보류 예외·오늘 정상 종료·중도 퇴실을 구별한다", () => {
  const state = (patch = {}) =>
    managementState({ ...c, ...patch }, 3, { kind: "idle" }, null, today)
      .allowed;
  assert.deepEqual(state(), {
    update: true,
    cancel: false,
    end: true,
    earlyExit: true,
    release: false,
  });
  assert.equal(state({ startDate: "2026-12-06" }).cancel, true);
  assert.equal(state({ startDate: today }).cancel, false);
  const held = state({ periodReviewHold: true });
  assert.equal(held.cancel, true);
  assert.equal(held.end, false);
  assert.equal(held.earlyExit, false);
  assert.equal(held.release, true);
  assert.equal(state({ plannedEndDate: "2026-12-06" }).end, false);
  assert.equal(state({ startDate: "2026-12-06" }).earlyExit, false);
});
test("종료된 계약도 검토 보류 해제 가능하지만 취소된 계약은 불가하다", () => {
  for (const state of ["ended", "early_terminated"] as const) {
    const allowed = managementState(
      { ...c, state, periodReviewHold: true },
      3,
      { kind: "idle" },
      null,
      today,
    ).allowed;
    assert.deepEqual(allowed, {
      update: false,
      cancel: false,
      end: false,
      earlyExit: false,
      release: true,
    });
  }
  assert.deepEqual(
    managementState(
      { ...c, state: "cancelled", periodReviewHold: true },
      3,
      { kind: "idle" },
      null,
      today,
    ).allowed,
    {
      update: false,
      cancel: false,
      end: false,
      earlyExit: false,
      release: false,
    },
  );
});
test("충돌 응답별 확인·외부 최신 버전과 성공 스냅샷을 구별한다", () => {
  const result = {
    kind: "error" as const,
    message: "conflict",
    conflict: {
      target: "contract" as const,
      current: { ...c, version: 4, monthlyRentKrw: 600000 },
    },
  };
  assert.equal(
    managementState(c, 3, result, null, today).current.monthlyRentKrw,
    600000,
  );
  assert.equal(
    managementState(c, 3, result, null, today).needsAcknowledgment,
    true,
  );
  const accepted = { result, version: 4 };
  assert.equal(
    managementState(c, 3, result, accepted, today).needsAcknowledgment,
    false,
  );
  assert.equal(
    managementState(c, 3, { ...result }, accepted, today).needsAcknowledgment,
    true,
  );
  assert.equal(
    managementState({ ...c, version: 5 }, 3, result, accepted, today)
      .needsAcknowledgment,
    true,
  );
  const success = {
    kind: "success" as const,
    message: "saved",
    data: { ...c, version: 4 },
  };
  assert.equal(
    managementState(c, 3, success, null, today).needsAcknowledgment,
    false,
  );
});
test("다른 계약 결과를 사용하지 않고 버전 상한에서 모든 변경을 막는다", () => {
  const result = {
    kind: "success" as const,
    message: "saved",
    data: { ...c, id: OTHER_ID, version: 9 },
  };
  assert.equal(managementState(c, 3, result, null, today).current.id, ID);
  assert.equal(
    Object.values(
      managementState(
        { ...c, version: 2147483647 },
        2147483647,
        { kind: "idle" },
        null,
        today,
      ).allowed,
    ).some(Boolean),
    false,
  );
});
test("충돌·성공 뒤 일반 오류가 와도 관측한 최신 계약과 버전을 되돌리지 않는다", () => {
  const conflict = {
    kind: "error" as const,
    message: "conflict",
    conflict: {
      target: "contract" as const,
      current: { ...c, version: 4, monthlyRentKrw: 600000 },
    },
  };
  const observed = managementState(c, 3, conflict, null, today).current;
  const failed = { kind: "error" as const, message: "입력 오류" };
  const after = managementState(c, 3, failed, null, today, observed);
  assert.equal(after.current.version, 4);
  assert.equal(after.current.monthlyRentKrw, 600000);
  assert.equal(after.needsAcknowledgment, true);
  const saved = { ...c, version: 5, state: "ended" as const };
  const afterSave = managementState(c, 3, failed, null, today, saved);
  assert.equal(afterSave.current.version, 5);
  assert.equal(afterSave.allowed.end, false);
  const newest = managementState(
    { ...c, version: 6 },
    3,
    failed,
    null,
    today,
    saved,
  );
  assert.equal(newest.current.version, 6);
});
