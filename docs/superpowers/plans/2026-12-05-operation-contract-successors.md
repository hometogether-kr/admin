# Operation contract successors Implementation Plan

> Execute inline with superpowers:executing-plans and test-driven-development; one independent whole-branch review.

**Goal:** 기존 계약의 재계약·방 이동 후속 계약 생성과 결과 연결.
**Architecture:** 전용 renew/move 경로, 공통 기간·금액·일정 컴포넌트 사용. OCT-01로 이전 게스트/방을 재조회하고 OCT-02에 previousContractId 포함. 게스트 임의 변경 금지, UUID 요청 키 유지.
**Tech Stack:** Next16/React19/Zod4/node:test/npm.
**Spec:** docs/superpowers/specs/2026-12-05-operation-contract-successors-design.md

## Global Constraints

Admin main 81a48fb(PR33), API main 3ad443e. API 변경/추가 의존성 없음. 기존 계약 자동 종료 금지. 중도 퇴실은 실제일, 그 외는 예정일 다음 날부터 새 계약. 금액은 대상 방 기본값 생략/null/0 구별. 생산 데이터 쓰기/머지/배포 금지.

## Review Focus

- 포함형 경계·윤년·9999-12-31·실제 중도 퇴실일 누락.
- 같은 방 호스트 유지/다른 방 호스트 변경 허용과 게스트 불변.
- 취소/보류·동시 변경은 API 권위이며 같은 요청 키의 재시도를 로컬 상태로 막지 않음.
- 새 이전 버전 반영 시 입력 유지·확인, 성공 뒤 중복 등록 유도 방지.
- 정확한 경로/쿼리/응답 관계·권한/출처·내부 데이터 제거·관련 캐시 갱신.

## Tasks

- [x] 1. successor-models.ts/tests: 경계 날짜·모드·관계·입력·복귀 경로 RED→GREEN.
- [x] 2. successor-actions.ts/tests: 이전 계약 조회 후 게스트 파생·모드 검사·정확한 본문/키·API 오류·응답·캐시·권한 RED→GREEN.
- [x] 3. renew/move 서버 경로·재사용 picker 제외 옵션·공통 후속 폼·확인/결과·계약 상세 진입/이력 링크. Chrome 합성 재계약/이동·충돌/보류·이전 자동 종료 없음 검증.
- [x] 4. 전체 test/type/lint/build, 독립 리뷰·수정, 기능별 커밋·사용/검증 문서·push·main PR.

## Ledger

이전 범위 사용자 승인·구현 및 PR 요청을 유지. 이전 작업 보존. 최신 main에서 격리 작업. Baseline 300개 통과. 신규 17개(모델 6/액션 11) 포함 317개 통과. 독립 전체 리뷰에서 조치할 문제 없음. Chrome 합성 재계약·다른 호스트 이동·기간 충돌 입력 유지/확인·보류/호스트 차단 검증 완료. 최종 전체 테스트 317개·route typegen·TypeScript·ESLint·Turbopack build 통과. 기능별 커밋 후 main 대상 PR 생성.
