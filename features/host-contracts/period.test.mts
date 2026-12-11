import assert from "node:assert/strict";
import test from "node:test";
import { contractPeriod, timestamp } from "./models";

test("실서버 ISO 날짜를 계약 기간의 YYYY-MM-DD로 표시한다", () => {
  assert.equal(
    contractPeriod("2026-12-10T00:00:00.000Z", "2027-12-10T00:00:00.000Z"),
    "2026-12-10 ~ 2027-12-10",
  );
});
test("날짜 전용 응답과 날짜 경계를 시간대 변환 없이 유지한다", () => {
  assert.equal(
    contractPeriod("2026-12-10", "2027-12-10"),
    "2026-12-10 ~ 2027-12-10",
  );
  assert.equal(
    contractPeriod("2026-12-31T23:00:00.000Z", "2027-12-31T23:00:00.000Z"),
    "2026-12-31 ~ 2027-12-31",
  );
  assert.equal(
    contractPeriod("2028-02-29", "2029-02-28"),
    "2028-02-29 ~ 2029-02-28",
  );
});
test("생성 전 안내와 누락되거나 잘못된 날짜를 안전하게 표시한다", () => {
  assert.equal(contractPeriod(null, null), "최초 계약서 생성 시 확정");
  assert.equal(contractPeriod("2026-12-10", null), "2026-12-10 ~ —");
  assert.equal(contractPeriod("2026-02-30", "invalid"), "— ~ —");
});
test("실제 체결 시각은 기존 한국 시간 표기를 유지한다", () => {
  const formatted = timestamp("2026-12-10T10:52:40.844Z");
  assert.match(formatted, /2026/);
  assert.match(formatted, /7:52/);
});
