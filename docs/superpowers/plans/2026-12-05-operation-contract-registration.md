# Operation contract registration Implementation Plan

> Execute inline with superpowers:executing-plans and test-driven-development; one fresh reviewer before PR.

**Goal:** 오프라인 계약 직접 등록·입주신청 확정과 결과 조회.
**Architecture:** 게스트/방 선택 뒤 공통 기간·금액 폼. 직접 등록은 UUID 키, 신청 확정은 expectedVersion와 고객 연결 상태를 사용. 안전한 신규/상세/확정 경로와 기존 이력 링크.
**Tech Stack:** Next16/React19/Zod4/node:test/npm.
**Spec:** docs/superpowers/specs/2026-12-05-operation-contract-registration-design.md

## Global Constraints

Admin main d654a5a (PR31), API main 3ad443e. 추가 의존성·API 변경 없음. OCT-01/02와 OPA-06만 신규 연결. 이전 계약 연결/계약 수정·퇴실 제외. 기본 금액은 생략, 미입력은 null. 실제 운영 쓰기/머지/배포 금지.

## Review Focus

- 같은 키·입력의 재시도와 키 재사용 오류, 입력 유지.
- 생략/null/0 금액과 포함형 퇴실일, 실제 날짜/역순/경계.
- 신청의 연결 고객 변경/확정·이탈 및 동일 버전 새 충돌은 재확인 필요.
- room unknown/보류, 기간 충돌과 자동 취소 영향 안내.
- 날짜/UUID/쿼리 위조·다른 출처/역할·응답 내부 데이터 유출 및 중복 확정 금지.

## Tasks

- [x] 1. `features/operation-contracts/models.ts`, `models.test.mts`: 입력/금액/경로/확정 상태 helper RED→GREEN. `lib/auth/operation-return-to.ts` 신규 exact paths/queries.
- [x] 2. `queries.ts`, `actions.ts`, `actions.test.mts`: OCT read/create + OPA confirm, 공개 스키마·키·버전·금액 body·캐시·권한/출처/상태 오류와 no replay RED→GREEN.
- [x] 3. 검색 가능한 서버 picker·기간/금액 form·일정 요약·읽기 전용 계약 상세 routes. 기존 방/고객/신청의 계약 등록·확정·상세 링크. Chrome 합성 흐름 검증.
- [x] 4. 전체 test/type/lint/build, 독립 리뷰·필요 수정, 기능별 커밋과 사용/검증 문서, push 및 main PR.

## Ledger

Baseline npm ci (lock unchanged), 253/253 tests pass. 이전 작업/워크트리 보존. 사용자가 앞선 범위를 승인하고 구현/PR 진행을 요청한 상태로 중복 승인 없이 진행.

Verification: new models/actions failed for missing modules before implementation, then 21 new + 253 baseline tests passed (274 total). Typegen/tsc/lint pass. Fresh reviewer: no findings. Chrome verified guest search/selection, room selection, default/null/0, Enter no-write, overlap input retention/retry, direct receipt and schedule refresh; application customer-change 409 acknowledgment, retained terms, explicit confirm then disabled duplicate confirmation, contract actual amounts and application link; unknown/hold blocking. Synthetic metrics: 4 writes (2 rejected conflicts, 2 successful contracts), 1 registration key, 2 contracts. Date-fill tool did not dispatch the React change event; real Arrow keys committed date values correctly, no product change for the tool artifact. History action strings translated for operator display. Final default Next16 Turbopack production build passed (exit 0) with test environment values.

Final: 274/274 tests, route typegen, tsc --noEmit, eslint, git diff --check passed. API source rechecked against origin/main with no changes. Local Next/synthetic API/login servers and browser tabs stopped. Four logical commits; PR state is recorded in forge metadata.
