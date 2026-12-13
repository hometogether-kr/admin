import assert from "node:assert/strict";
import { test } from "node:test";
import {
  offlineContractDetailSchema,
  operatingRoomSchema,
} from "@/lib/api/operation-schemas";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { contract, room, ID, OTHER_ID } from "../operation-api/test-fixtures";
import {
  successorHref,
  successorInputSchema,
  predecessorBoundary,
  nextContractDate,
  successorEligibility,
} from "./successor-models";
const prior = offlineContractDetailSchema.parse(contract);
const target = operatingRoomSchema.parse({ ...room, id: OTHER_ID });
test("다음 입주일은 마지막 확보일 다음 날이며 윤년·최대 날짜를 처리한다", () => {
  assert.equal(nextContractDate("2027-02-28"), "2027-03-01");
  assert.equal(nextContractDate("2028-02-28"), "2028-02-29");
  assert.equal(nextContractDate("2028-02-29"), "2028-03-01");
  assert.equal(nextContractDate("9999-12-31"), null);
  assert.equal(nextContractDate("bad"), null);
});
test("중도 퇴실 기준은 실제일이고 정상 종료는 예정일을 사용한다", () => {
  assert.equal(
    predecessorBoundary({
      ...prior,
      state: "early_terminated",
      actualEndDate: "2027-02-10",
    }),
    "2027-02-10",
  );
  assert.equal(
    predecessorBoundary({
      ...prior,
      state: "early_terminated",
      actualEndDate: null,
    }),
    null,
  );
  assert.equal(
    predecessorBoundary({
      ...prior,
      state: "ended",
      actualEndDate: "2027-04-02",
    }),
    "2027-03-31",
  );
});
test("재계약은 같은 방·같은 호스트, 방 이동은 다른 방·다른 호스트도 허용한다", () => {
  assert.equal(successorEligibility(prior, "renew", target).allowed, true);
  assert.equal(
    successorEligibility(prior, "renew", {
      ...target,
      host: { ...target.host, id: ID },
    }).allowed,
    false,
  );
  assert.equal(successorEligibility(prior, "move", target).allowed, false);
  assert.equal(
    successorEligibility(prior, "move", {
      ...target,
      id: ID,
      host: { ...target.host, id: ID },
    }).allowed,
    true,
  );
});
test("취소·검토 보류·관계 누락·대상 보류·미확인 중도 퇴실은 새 등록 불가하다", () => {
  for (const patch of [
    { state: "cancelled" as const },
    { periodReviewHold: true },
    { guest: null },
    { operatingRoom: null },
    { state: "early_terminated" as const, actualEndDate: null },
  ])
    assert.equal(
      successorEligibility({ ...prior, ...patch }, "renew", target).allowed,
      false,
    );
  assert.equal(
    successorEligibility(prior, "renew", {
      ...target,
      scheduleHold: { active: true, reason: "QA" },
    }).allowed,
    false,
  );
  assert.equal(
    successorEligibility({ ...prior, state: "ended" }, "renew", target).allowed,
    true,
  );
});
test("후속 입력은 이전 ID와 키를 검증하고 금액 null·0·생략을 보존한다", () => {
  const input = {
    mode: "renew",
    previousContractId: ID,
    operatingRoomId: OTHER_ID,
    requestKey: ID,
    startDate: "2027-04-01",
    plannedEndDate: "2027-06-30",
    exitFeeKrw: 0,
    managementFeeKrw: null,
  };
  assert.deepEqual(successorInputSchema.parse(input), input);
  assert.equal(
    successorInputSchema.safeParse({ ...input, durationMonths: 3 }).success,
    true,
  );
  for (const patch of [
    { mode: "wrong" },
    { previousContractId: "bad" },
    { requestKey: "bad" },
    { startDate: "2027-02-29" },
    { plannedEndDate: "2027-03-31" },
    { durationMonths: 2 },
    { guestId: OTHER_ID },
    { depositKrw: 1000000001 },
  ])
    assert.equal(
      successorInputSchema.safeParse({ ...input, ...patch }).success,
      false,
    );
});
test("후속 경로는 UUID와 허용된 방 검색 쿼리만 지원한다", () => {
  assert.equal(successorHref(ID, "renew"), `/operation/contracts/${ID}/renew`);
  const move = `/operation/contracts/${ID}/move?roomId=${OTHER_ID}&page=2&limit=20`;
  assert.equal(normalizeReturnTo(move), move);
  assert.equal(
    normalizeReturnTo(successorHref(ID, "renew")),
    successorHref(ID, "renew"),
  );
  for (const path of [
    `/operation/contracts/${ID}/renew?roomId=${OTHER_ID}`,
    `/operation/contracts/${ID}/move?guestId=${OTHER_ID}`,
    `/operation/contracts/${ID}/move?roomId=bad`,
    `/operation/contracts/${ID}/move?page=0`,
    `/operation/contracts/${ID}/move?name=a&name=b`,
  ])
    assert.equal(normalizeReturnTo(path), "/");
  assert.equal(
    normalizeReturnTo(`/operation/contracts/${ID}/move?name=&roomId=`),
    `/operation/contracts/${ID}/move`,
  );
});
