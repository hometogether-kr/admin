# Host Online Contracts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 관리자에서 집주인 계약 초안·조건·진행 상태·체결 PDF를 관리한다.
**Architecture:** 기존 Next 관리자 인증·API operation allowlist·Server Actions를 재사용한다. 별도 API 저장소에 read service/controller를 추가하며 기존 명령은 그대로 연결한다.
**Tech Stack:** Next 16.2.10 / React 19 / Zod 4 / NestJS / PostgreSQL.
**Spec:** docs/superpowers/specs/2026-12-11-host-online-contracts.md

## Global Constraints
- 최고 관리자 전용, no-store, 민감값/토큰 비노출.
- 금액 정수 KRW 0..2147483647; 특약 10000자; 버전 충돌 시 새로 확인.
- 카카오 발송·입주일·정기 SMS 보류. 템플릿 자동 선택 금지.

## Review Focus
- 다른 관리자 역할의 직접 URL/액션 접근 거부.
- 빈 목록/만료 로그인/잘못된 ID/실패 PDF의 정직한 상태.
- 완료·종료 계약 편집 거부 및 stale version 보호.
- 중복 제출·재시도 시 동일 멱등키 유지.
- PDF 프록시 상한·인증·no-store 및 원격 URL 비노출.

### Task 1: Read API
Files: API host-contract/admin read service/controller, integration test, authorization inventory.
Interfaces: GET /admin/host-contracts?page&limit&status -> {items,total,page,limit,totalPages}; GET /:id -> summary+specialTerms+templateVersionId+timestamps; GET /templates -> {items:[{id,version,sourceReference,sealVersion}]}.
- [ ] RED: integration tests for pagination/status, masking, detail secrets absent, 404, active templates.
- [ ] GREEN: bound SQL read service, SUPER guards/controller, inventory.
- [ ] Verify: integration Jest + tsc + authority inventory tests; commit API read feature.

### Task 2: Admin UI
Files: features/host-contracts/*, app/(dashboard)/host-contracts/*, lib/api/operations.ts, roles, proxy, return-to, transport binary support.
Interfaces: Task 1 DTO schema feeds list/detail; existing POST/PATCH/PDF commands use UUID key and expectedVersion.
- [ ] RED: tests validation, stage/status, permissions, return-to, idempotency headers, PDF failures.
- [ ] GREEN: list/create/detail/forms, error/loading boundaries, protected bounded PDF route.
- [ ] Verify: tests, lint, tsc, build, browser QA; commit contracts and UI separately.

### Task 3: Review and delivery
- [ ] Fresh whole-change review, fix important findings; required checks green.
- [ ] Document API-before-admin rollout, deferred delivery, honest QA limits; create one PR per repository.
