import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { studentApplicationDetailSchema } from "@/lib/api/operation-schemas";
import { application, ID, OTHER_ID } from "../operation-api/test-fixtures";
import {
  createInputSchema,
  confirmInputSchema,
  contractNewHref,
  confirmationHref,
  parseSelection,
  amountBody,
  confirmationState,
} from "./models";
const dates = { startDate: "2027-01-01", plannedEndDate: "2027-03-31" };
const terms = {
  durationMonths: 3,
  monthlyRentKrw: 500000,
  signedOn: "2026-12-20",
  houseStructure: "villa",
};
test("금액 모드는 방 기본값 생략·null·0·정수를 구별한다", () => {
  assert.deepEqual(
    amountBody({
      monthlyRentKrwMode: "default",
      managementFeeKrwMode: "none",
      exitFeeKrwMode: "custom",
      exitFeeKrw: "0",
      depositKrwMode: "custom",
      depositKrw: "1000000",
    }),
    { managementFeeKrw: null, exitFeeKrw: 0, depositKrw: 1000000 },
  );
});
test("직접 등록은 날짜와 대상을 검증하고 이전 계약 입력을 받지 않는다", () => {
  assert.deepEqual(
    createInputSchema.parse({
      guestId: ID,
      operatingRoomId: OTHER_ID,
      ...dates,
    }),
    { guestId: ID, operatingRoomId: OTHER_ID, ...dates },
  );
  for (const patch of [
    { guestId: "bad" },
    { startDate: "2027-02-29" },
    { plannedEndDate: "2026-12-31" },
    { startDate: "2027-1-1" },
    { previousContractId: ID },
    { monthlyRentKrw: -1 },
    { depositKrw: 1000000001 },
    { exitFeeKrw: 0.1 },
  ])
    assert.equal(
      createInputSchema.safeParse({
        guestId: ID,
        operatingRoomId: OTHER_ID,
        ...dates,
        ...patch,
      }).success,
      false,
    );
  for (const [durationMonths, ok] of [
    [3, true],
    [2, false],
    [0, false],
    [61, false],
  ] as const)
    assert.equal(
      createInputSchema.safeParse({
        guestId: ID,
        operatingRoomId: OTHER_ID,
        ...dates,
        durationMonths,
      }).success,
      ok,
    );
  assert.equal(
    createInputSchema.safeParse({
      guestId: ID,
      operatingRoomId: OTHER_ID,
      startDate: "2028-02-29",
      plannedEndDate: "2028-02-29",
    }).success,
    true,
  );
});
test("신청 확정은 고객 ID 없이 버전·방·기간·금액을 검증한다", () => {
  assert.deepEqual(
    confirmInputSchema.parse({
      id: ID,
      expectedVersion: "3",
      operatingRoomId: OTHER_ID,
      ...dates,
      ...terms,
      depositKrw: null,
    }),
    {
      id: ID,
      expectedVersion: 3,
      operatingRoomId: OTHER_ID,
      ...dates,
      ...terms,
      depositKrw: null,
    },
  );
  for (const patch of [
    { expectedVersion: "0" },
    { expectedVersion: "2147483648" },
    { guestId: ID },
    { previousContractId: ID },
    { durationMonths: undefined },
    { durationMonths: 4 },
    { monthlyRentKrw: undefined },
    { monthlyRentKrw: null },
    { monthlyRentKrw: 0 },
    { monthlyRentKrw: 100000001 },
    { signedOn: undefined },
    { signedOn: "2026-02-30" },
    { houseStructure: undefined },
    { houseStructure: "officetel" },
  ])
    assert.equal(
      confirmInputSchema.safeParse({
        id: ID,
        expectedVersion: "3",
        operatingRoomId: OTHER_ID,
        ...dates,
        ...terms,
        ...patch,
      }).success,
      false,
    );
});
test("방 기본값 사용은 임의 입력을 보내지 않고 잘못된 모드·직접 금액은 거절한다", () => {
  assert.deepEqual(
    amountBody({ monthlyRentKrwMode: "default", monthlyRentKrw: "999" }),
    {},
  );
  for (const patch of [
    { exitFeeKrwMode: "custom", exitFeeKrw: "" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "1e3" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "-1" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "1000000001" },
    { exitFeeKrwMode: "invalid" },
  ])
    assert.throws(() => amountBody(patch));
});
test("선택 단계는 유효한 UUID와 bounded 검색만 보존한다", () => {
  assert.deepEqual(
    parseSelection({
      guestId: ID,
      roomId: OTHER_ID,
      name: " 학생 ",
      page: "2",
      limit: "50",
    }),
    { guestId: ID, roomId: OTHER_ID, name: "학생", page: 2, limit: 50 },
  );
  const q = parseSelection({
    guestId: "bad",
    roomId: ["a", "b"],
    page: "0",
    limit: "101",
  });
  assert.equal(q.guestId, undefined);
  assert.equal(q.roomId, undefined);
  assert.equal(q.page, 1);
  assert.equal(q.limit, 20);
  assert.equal(
    contractNewHref({ guestId: ID, roomId: OTHER_ID }),
    `/operation/contracts/new?guestId=${ID}&roomId=${OTHER_ID}`,
  );
  assert.equal(
    confirmationHref(ID, { roomId: OTHER_ID }),
    `/operation/applications/${ID}/confirm?roomId=${OTHER_ID}`,
  );
});
test("신규·상세·신청 확정 복귀 경로는 정확한 쿼리만 허용한다", () => {
  for (const path of [
    "/operation/contracts/new",
    `/operation/contracts/${ID}`,
    `/operation/contracts/new?guestId=${ID}&roomId=${OTHER_ID}`,
    `/operation/applications/${ID}/confirm?roomId=${OTHER_ID}&page=2&name=%ED%95%99%EC%83%9D`,
  ])
    assert.equal(normalizeReturnTo(path), path);
  for (const path of [
    "/operation/contracts",
    `/operation/contracts/${ID}/edit`,
    `/operation/contracts/${ID}?roomId=${OTHER_ID}`,
    `/operation/applications/${ID}/confirm?guestId=${OTHER_ID}`,
    `/operation/contracts/new?guestId=${ID}&guestId=${OTHER_ID}`,
    `/operation/contracts/new?roomId=bad`,
  ])
    assert.equal(normalizeReturnTo(path), "/");
});
test("신청 확정은 연결된 접수만 가능하고 충돌은 응답마다 확인한다", () => {
  const a = studentApplicationDetailSchema.parse(application);
  assert.equal(
    confirmationState(a, 3, { kind: "idle" }, null).canConfirm,
    true,
  );
  for (const patch of [
    { linkStatus: "review" as const },
    { customer: null },
    { processingStatus: "closed" as const },
    { processingStatus: "contracted" as const },
    { version: 2147483647 },
  ])
    assert.equal(
      confirmationState({ ...a, ...patch }, 3, { kind: "idle" }, null)
        .canConfirm,
      false,
    );
  const result = {
    kind: "error" as const,
    message: "conflict",
    conflict: {
      target: "application" as const,
      current: {
        ...a,
        version: 4,
        customer: { ...a.customer!, id: OTHER_ID, name: "변경고객" },
      },
    },
  };
  assert.equal(confirmationState(a, 3, result, null).needsAcknowledgment, true);
  assert.equal(
    confirmationState(a, 3, result, { result, version: 4 }).needsAcknowledgment,
    false,
  );
  assert.equal(
    confirmationState(a, 3, { ...result }, { result, version: 4 })
      .needsAcknowledgment,
    true,
  );
  assert.equal(
    confirmationState({ ...a, version: 5 }, 3, result, { result, version: 4 })
      .needsAcknowledgment,
    true,
  );
});
