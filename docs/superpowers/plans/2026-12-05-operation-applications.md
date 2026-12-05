# Operation applications Implementation Plan

> Execute inline with superpowers:executing-plans; use test-driven-development and one independent final review.

**Goal:** 입주신청 조회·정정·게스트 연결·이탈 처리 Admin PR.
**Architecture:** 기존 super-only 운영 CRM 안에 목록/상세를 추가. 단일 controlled mutation form이 최신 스냅샷과 버전 확인을 공유. 서버는 OPA-01~05만 호출.
**Tech Stack:** Next16/React19/Zod4/node:test/npm.
**Spec:** docs/superpowers/specs/2026-12-05-operation-applications-design.md

## Global Constraints

API main 3ad443e, Admin main c21d044. 추가 의존성 없음. 계약 확정 제외. 원본 답변 읽기 전용. 권한·same-origin·public-schema·정확한 return-to 규칙 유지. 자동 재시도 금지.

## Review Focus

- null 삭제와 생략의 차이: 선택하지 않은 정정값은 재접수 보호를 새로 설정하지 않아야 한다.
- 같은 버전 재충돌과 외부 갱신: 확인한 응답만 재시도 허용.
- 이탈/확정 뒤 고객 연결·이탈 요청 차단, 정정은 허용.
- 후보 아닌 UUID·다른 역할·다른 출처·위조 버전은 서버 검사.
- labels/answers 중첩 JSON과 외부 URL: React 이스케이프, HTTPS 링크만, 원본/내부필드 유출 금지.

## Tasks

- [x] 1. `features/operation-applications/{models.ts,models.test.mts}`: 목록/입력/경로/충돌 모델 RED→GREEN; `lib/auth/operation-return-to.ts` 신청 allowlist 및 tests. 선택 필드, 연락처·null·최대값·상태/충돌/안전 URL 회귀 테스트.
- [x] 2. `{queries.ts,actions.ts,actions.test.mts}`: OPA-01/02 read 및 OPA-03~05 mutation. 실제 wrapper/session/transport로 권한·출처·정확한 body·캐시·409 no replay RED→GREEN.
- [x] 3. 목록/상세 App routes와 단일 editor/view, 운영 탭 및 고객 이력 링크. 합성 데이터로 브라우저 검색/정정/연결/이탈/충돌 확인. 전체 테스트/tsc/lint/build와 독립 리뷰.
- [x] 4. 사용/검증 문서, 기능별 커밋, 원격 push 및 main 대상 PR. merge/deploy는 하지 않는다.

## Ledger

Baseline: npm ci lockfile unchanged; 234/234 tests pass. API DTO/service has no difference from origin/main 3ad443e. Scope confirmed in preceding user messages; implementation authorized. Existing sibling worktrees preserved.

Browser regression: after successful customer linking, native select values reset to metadata/empty although the controlled editor still rendered link mode. Read-only DOM evaluation reproduced operationValue=metadata and candidateValue=empty. Cancel native reset events so action completion preserves selections and checkboxes; verify the same flow again in Chrome.

Verification: 253 tests pass (19 new), tsc and ESLint pass. Fresh reviewer found no actionable issues including reset delta. Chrome synthetic 22-row pagination/search, metadata save, conflict blocked until explicit acknowledgment, retry, customer link/relink, close cancellation/confirmation/status gating, closed-state metadata null deletion pass. Native reset fix verified after a new successful link: selection and checkbox retained. Final default Next16 Turbopack production build passed (exit 0) with test environment values.

Final verification: npm test 253/253, route typegen, tsc --noEmit, eslint, git diff --check passed. Temporary synthetic API/auth/Next servers stopped. Independent review after browser reset fix: no findings. Commit/PR completion is recorded in Git history and PR metadata.
