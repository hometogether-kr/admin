# Operation contract management Implementation Plan

> Execute inline with superpowers:executing-plans and test-driven-development, then one fresh independent reviewer.

**Goal:** 계약 상세에서 수정·취소·정상 종료·중도 퇴실·검토 보류 해제.
**Architecture:** 단일 controlled editor와 최신 공개 상세 스냅샷. OCT-03~07 요청마다 same-origin/super·schema·expectedVersion 검증. 기존 계약 조회/캐시 기반 재사용.
**Tech Stack:** Next16/React19/Zod4/node:test/npm.
**Spec:** docs/superpowers/specs/2026-12-05-operation-contract-management-design.md

## Global Constraints

Admin main 5c4c337(PR32), API main 3ad443e. 새 의존성/API 변경 없음. 모든 날짜는 포함형, 오늘은 KST. 기존 계약 금액 유지=생략, 미입력=null, 0=0. 이전/후속 계약 생성 범위 제외. 실제 운영 데이터 쓰기/머지/배포 금지.

## Review Focus

- 예정 종료와 실제 퇴실/확보 종료의 차이, 중도 퇴실이 예정일 이후인 경우.
- 취소의 KST 경계·periodReviewHold 예외, 종료 상태의 보류 해제, cancelled 보류 불가.
- 선택하지 않은 기간/금액을 충돌 후 오래된 값으로 덮어쓰지 않음.
- 동일 버전 새 충돌·더 최신 서버 prop·종료된 계약 상태 재확인.
- partial 날짜 순서/금액/null/사유 제한, 권한·출처·대상 응답·키 미사용·관련 캐시 갱신.

## Tasks

- [x] 1. management-models.ts/tests: 상태/KST/선택 입력/버전·최신 스냅샷 모델 RED→GREEN.
- [x] 2. management-actions.ts/tests + cache helper: OCT-03~07 정확한 body·경로, 409/current·오류 안내·권한/출처·재전송 금지 RED→GREEN.
- [x] 3. 계약 상세 뷰 추출·단일 editor·작업별 필드/확인 dialog/충돌 비교·최신 결과. 합성 Chrome 수정/취소/종료/중도 퇴실/보류/충돌 흐름 검증.
- [x] 4. 전체 테스트/type/lint/build, 독립 리뷰·필요 수정, 기능별 커밋·사용/검증 문서·push·main PR.

## Ledger

사용자가 위 범위를 승인하고 구현/PR을 요청함. 최신 main에서 격리 작업, 이전 작업 보존. Baseline 274/274 tests pass.

Review P2 verified RED: props v3 + observed conflict v4 + plain error fell back to v3. Retain the highest observed snapshot in editor state and feed it to the state model independently of feedback. Regression covers both conflict and successful-ended snapshots followed by ordinary errors; newer server props still win.

Browser QA: latest unselected rent retained at 600000 after conflict while managementFee=null/exitFee=0 saved; cancel dialogue dismissal preserves input then cancel blocks all operations; normal end actual=2026-12-04 while hold=2026-11-30; early exit after planned actual/hold=2026-12-04 with residence record; held cancellation exception, release overlap failure then explicit retry, ended+held release with ended state retained. 8 requests, 6 successful operations, 2 errors; no production writes. Synthetic API/auth/Next servers and tabs stopped. Focused reviewer confirms retained-snapshot fix addressed. Final 300/300 tests, route typegen, tsc --noEmit, ESLint, git diff --check and default Next16 Turbopack production build passed (exit 0) with test environment values.

Final synthetic check: modified contract retained latest monthlyRent=600000 while managementFee=null and exitFee=0; normal end actual=12/4 vs hold=11/30; early exit actual/hold=12/4; both exits produced one residence record each. Main remained 5c4c337. Four logical commits; forge metadata records PR completion.
