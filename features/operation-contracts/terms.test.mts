import assert from "node:assert/strict";
import { test } from "node:test";
import { operatingRoomSchema } from "@/lib/api/operation-schemas";
import { room as fixture } from "../operation-api/test-fixtures";
import {
  confirmationTerms,
  depositPreview,
  draftEndDate,
  emptyTerms,
  periodBody,
} from "./terms";
import { plannedEndDateFor } from "./contract-period";
const room = operatingRoomSchema.parse(fixture);
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};
test("개월 수의 종료일은 API와 같은 월말 규칙으로 계산한다", () => {
  for (const [start, months, end] of [
    ["2027-03-10", 3, "2027-06-09"],
    ["2027-03-01", 1, "2027-03-31"],
    ["2027-01-31", 1, "2027-02-28"],
    ["2028-01-31", 1, "2028-02-29"],
    ["2027-01-29", 1, "2027-02-28"],
    ["2027-08-31", 6, "2028-02-29"],
    ["2026-12-15", 60, "2031-12-14"],
  ] as const)
    assert.equal(plannedEndDateFor(start, months), end);
  for (const [start, months] of [
    ["", 1],
    ["2027-02-30", 1],
    ["2027-03-10", 0],
    ["2027-03-10", 61],
    ["2027-03-10", 1.5],
    ["9999-12-31", 1],
  ] as const)
    assert.equal(plannedEndDateFor(start, months), null);
});
test("개월 수로 등록하면 개월 수와 계산한 종료일을 함께 보낸다", () => {
  assert.deepEqual(
    periodBody(
      form({
        periodMode: "months",
        startDate: "2027-01-31",
        durationMonths: "1",
        plannedEndDate: "2099-01-01",
      }),
    ),
    {
      startDate: "2027-01-31",
      durationMonths: 1,
      plannedEndDate: "2027-02-28",
    },
  );
  assert.deepEqual(
    periodBody(
      form({
        periodMode: "date",
        startDate: "2027-01-31",
        durationMonths: "1",
        plannedEndDate: "2027-02-10",
      }),
    ),
    { startDate: "2027-01-31", plannedEndDate: "2027-02-10" },
  );
  for (const durationMonths of ["", "0", "61", "1.5", "1e1"])
    assert.equal(
      periodBody(
        form({ periodMode: "months", startDate: "2027-01-31", durationMonths }),
      ).plannedEndDate,
      null,
    );
});
test("화면의 종료일은 선택한 입력 방식만 따른다", () => {
  const draft = {
    ...emptyTerms(),
    startDate: "2027-03-10",
    durationMonths: "3",
    plannedEndDate: "2027-12-31",
  };
  assert.equal(draftEndDate(draft), "2027-06-09");
  assert.equal(
    draftEndDate({ ...draft, periodMode: "date" as const }),
    "2027-12-31",
  );
  assert.equal(draftEndDate({ ...draft, durationMonths: "" }), null);
});
test("자동 보증금은 방이 아니라 계약 월세의 2배로 보여준다", () => {
  const draft = emptyTerms();
  const rent = (mode: "default" | "custom" | "none", value = "") => ({
    ...draft,
    modes: { ...draft.modes, monthlyRentKrw: mode },
    amounts: { ...draft.amounts, monthlyRentKrw: value },
  });
  assert.equal(depositPreview(room, rent("custom", "350000")), 700000);
  assert.equal(depositPreview(room, rent("custom", "0")), 0);
  assert.equal(depositPreview(room, rent("default")), 1000000);
  assert.equal(depositPreview(room, rent("none")), null);
  assert.equal(depositPreview(room, rent("custom", "")), undefined);
  assert.equal(depositPreview(room, rent("custom", "abc")), undefined);
  assert.equal(
    depositPreview({ ...room, depositAuto: false }, rent("custom", "350000")),
    1000000,
  );
});
test("신청 확정은 방 월세를 직접 입력값으로 채우고 체결일·건물 구조는 비워 둔다", () => {
  const draft = confirmationTerms(room);
  assert.equal(draft.periodMode, "months");
  assert.equal(draft.modes.monthlyRentKrw, "custom");
  assert.equal(draft.amounts.monthlyRentKrw, "500000");
  assert.equal(draft.signedOn, "");
  assert.equal(draft.houseStructure, "");
  for (const monthlyRentKrw of [null, 0])
    assert.equal(
      confirmationTerms({ ...room, monthlyRentKrw }).amounts.monthlyRentKrw,
      "",
    );
});
