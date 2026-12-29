import "server-only";

import { adminActionFailure, type AdminActionError } from "@/lib/actions/result";
import { parseOperationConflict, type OperationConflict } from "@/lib/api/operation-schemas";
import type { AdminOperationId } from "@/lib/api/operations";
import { adminHttpErrorSchema } from "@/lib/api/http-error-schema";

export const ADMIN_API_ERROR_KINDS = [
  "request",
  "http",
  "timeout",
  "transport",
  "invalidJson",
  "schema",
  "unexpectedStatus",
  "refresh",
  "unexpected",
] as const;

export type AdminApiErrorKind = (typeof ADMIN_API_ERROR_KINDS)[number];

type AdminApiErrorInput = {
  readonly kind: AdminApiErrorKind;
  readonly operationId: AdminOperationId;
  readonly status?: number;
  readonly code?: string;
  readonly cause?: Error;
  readonly conflict?: OperationConflict;
};

const INTERNAL_MESSAGES = {
  request: "The administrator API request is invalid.",
  http: "The administrator API returned an HTTP failure.",
  timeout: "The administrator API request timed out.",
  transport: "The administrator API request failed in transport.",
  invalidJson: "The administrator API response is not valid JSON.",
  schema: "The administrator API response does not match its schema.",
  unexpectedStatus: "The administrator API returned an unexpected success status.",
  refresh: "The administrator session refresh failed.",
  unexpected: "The administrator action failed unexpectedly.",
} as const satisfies Record<AdminApiErrorKind, string>;

export class AdminApiError extends Error {
  readonly name = "AdminApiError";
  readonly kind: AdminApiErrorKind;
  readonly operationId: AdminOperationId;
  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly conflict: OperationConflict | undefined;

  constructor(input: AdminApiErrorInput) {
    super(INTERNAL_MESSAGES[input.kind], { cause: input.cause });
    this.kind = input.kind;
    this.operationId = input.operationId;
    this.status = input.status;
    this.code = input.code;
    this.conflict = input.conflict;
  }
}

const STATUS_ACTION_MESSAGES = {
  400: "요청 내용을 확인해 주세요.",
  401: "로그인이 만료되었습니다. 다시 로그인해 주세요.",
  403: "이 작업을 수행할 권한이 없습니다.",
  404: "대상을 찾을 수 없습니다.",
  409: "다른 변경과 충돌했습니다. 새로고침 후 다시 시도해 주세요.",
  422: "입력값을 확인해 주세요.",
} as const;

export async function adminApiStatusError(response: Response, operationId: AdminOperationId, expectedId?: string): Promise<AdminApiError> {
  let cause: Error | undefined;
  let code: string | undefined;
  let conflict: OperationConflict | undefined;
  try {
    const payload: unknown = await response.json();
    const parsed = adminHttpErrorSchema.safeParse(payload);
    if (!parsed.success) cause = parsed.error;
    else if (parsed.data.statusCode === response.status) {
      code = parsed.data.code;
      if (response.status === 409 && code === "VERSION_CONFLICT") {
        conflict = parseOperationConflict(operationId, parsed.data.current, expectedId);
      }
    }
  } catch (parseCause) {
    if (parseCause instanceof Error) cause = parseCause;
    else throw parseCause;
  }
  return new AdminApiError({
    kind: response.status >= 400 && response.status <= 599 ? "http" : "unexpectedStatus",
    operationId, status: response.status, code, cause, conflict,
  });
}

export function adminApiFailureResult(error: AdminApiError): AdminActionError {
  // Upstream bodies and internal causes stay server-side; clients receive stable Korean copy.
  if (error.operationId === "USR-16" && error.status === 409 && error.code === "CUSTOMER_LINK_REVIEW_REQUIRED") {
    return adminActionFailure("운영 고객 후보가 여러 명이거나 이미 연결되어 있습니다. 후보를 다시 확인해 주세요.");
  }
  if (error.operationId === "USR-08" && error.status === 409 && error.code === "MEMBER_MANAGEMENT_VERSION_REQUIRED") {
    return adminActionFailure("회원관리 방식이 변경됐습니다. 새로고침한 뒤 열람 사유를 선택해 주세요.");
  }
  if(error.operationId === "HCT-10" && error.kind === "http") {
    if(error.status === 503 && error.code === "NOTIFICATIONS_NOT_READY") return adminActionFailure("알림톡 발송 설정과 승인된 템플릿이 아직 준비되지 않았습니다.");
    if(error.status === 409 && error.code === "NOTIFICATION_IN_PROGRESS") return adminActionFailure("이미 발송 처리 중입니다. 새로고침하여 전달 결과를 먼저 확인해 주세요.");
    if(error.status === 409 && error.code === "TEMPLATE_NOT_READY") return adminActionFailure("활성 계약서 템플릿을 지정한 뒤 발송해 주세요.");
  }

  if (error.operationId === "SET-04" && error.kind === "http" && error.status === 409) {
    const messages: Readonly<Record<string, string>> = {
      SETTLEMENT_VERSION_CONFLICT: "거래나 회차 정보가 변경됐습니다. 갱신된 잔액과 상태를 확인한 뒤 다시 반영해 주세요.",
      ALLOCATION_AMOUNT_EXCEEDED: "배분 금액이 미배분 잔액 또는 회차 잔액을 넘습니다. 최신 잔액을 확인해 주세요.",
      INITIAL_PAYMENT_CUTOFF: "최초 납부 마감이 지나 입금을 운영 검토로 기록했습니다. 처리 이력을 확인해 주세요.",
      CONTRACT_CANCELLED_REVIEW_REQUIRED: "취소된 계약의 입금입니다. 처리 이력을 확인해 주세요.",
      IDEMPOTENCY_KEY_REUSED: "이 요청 키는 이미 사용됐습니다. 처리 이력을 새로 확인해 주세요.",
      PRICING_PENDING: "회차 납부액이 아직 확정되지 않았습니다.",
      CONTRACT_LEDGER_MISMATCH: "기존 계약 청구와 대조 내역이 일치하지 않습니다. 운영 확인이 필요합니다.",
    };
    if (error.code && Object.hasOwn(messages, error.code)) return adminActionFailure(messages[error.code]);
  }
  if (["OCT-03", "OCT-04", "OCT-05", "OCT-06", "OCT-07"].includes(error.operationId) && error.kind === "http" && (error.status === 400 || error.status === 409)) {
    const messages: Readonly<Record<string, string>> = {
      OFFLINE_CONTRACT_STATE_INVALID: "현재 계약 상태에서는 이 작업을 할 수 없습니다. 상태·입주일·예정 퇴실일과 검토 보류를 확인해 주세요.",
      ACCEPTED_PERIOD_OVERLAP: "다른 온라인·오프라인 계약의 확보 기간과 겹칩니다. 방 일정을 확인해 주세요.",
      PREVIOUS_CONTRACT_HAS_SUCCESSOR: "연결된 후속 계약을 먼저 취소한 뒤 이 계약을 취소해 주세요.",
      PREVIOUS_CONTRACT_PERIOD_OVERLAP: "이전·후속 계약의 확보 기간과 경계가 겹칩니다. 연결된 계약의 기간을 확인해 주세요.",
      PREVIOUS_CONTRACT_INVALID: "이전 계약의 게스트·방·호스트와 취소 여부를 확인해 주세요.",
      ROOM_SCHEDULE_UNVERIFIED: "방 또는 계약의 일정 검토 보류를 먼저 확인해 주세요. 확인되지 않은 일정을 늘리거나 확정할 수 없습니다.",
      LEGACY_CONTRACT_PERIOD_UNVERIFIED: "기존 계약 기간을 확인할 수 없습니다. 방 일정을 검토해 주세요.",
    };
    if (error.code && Object.hasOwn(messages, error.code)) return adminActionFailure(messages[error.code]);
  }
  if (["OCT-02", "OPA-06"].includes(error.operationId) && error.kind === "http" && (error.status === 400 || error.status === 409)) {
    const messages: Readonly<Record<string, string>> = {
      IDEMPOTENCY_KEY_REUSED: "다른 입력으로 이미 처리된 등록 요청입니다. 기존 계약과 방 일정을 확인한 뒤 새 등록을 시작해 주세요.",
      CUSTOMER_TYPE_MISMATCH: "게스트 고객으로만 계약을 등록할 수 있습니다. 고객 유형을 확인해 주세요.",
      PREVIOUS_CONTRACT_INVALID: "같은 게스트의 취소되지 않은 이전 계약이어야 합니다. 재계약은 같은 방·호스트인지 확인해 주세요.",
      PREVIOUS_CONTRACT_PERIOD_OVERLAP: "새 입주일은 이전 계약의 확보 종료일 다음 날 이후여야 합니다. 이전·후속 계약 기간을 확인해 주세요.",
      STUDENT_APPLICATION_NOT_LINKED: "입주신청을 게스트 고객에게 연결한 뒤 계약을 확정해 주세요.",
      STUDENT_APPLICATION_STATE_INVALID: "접수 상태의 신청만 계약으로 확정할 수 있습니다. 현재 신청 상태를 확인해 주세요.",
      STUDENT_APPLICATION_CONFIRMATION_MISMATCH: "이미 다른 입력으로 확정된 신청입니다. 기존 계약을 확인해 주세요.",
      STUDENT_APPLICATION_CONFIRMATION_UNVERIFIED: "최초 확정 입력을 검증할 수 없습니다. 기존 계약을 확인해 주세요.",
      ACCEPTED_PERIOD_OVERLAP: "기존 온라인·오프라인 계약의 확보 기간과 겹칩니다. 방 일정에서 기간을 확인해 주세요.",
      ROOM_SCHEDULE_UNVERIFIED: "방 일정이 확인 중이거나 보류 상태입니다. 보류된 계약을 확인한 뒤 등록해 주세요.",
      LEGACY_CONTRACT_PERIOD_UNVERIFIED: "기존 계약 기간을 확인할 수 없습니다. 방 일정을 검토한 뒤 등록해 주세요.",
    };
    if (error.code && Object.hasOwn(messages, error.code)) return adminActionFailure(messages[error.code]);
  }
  if (["OPC-03", "OPR-04", "OPR-05"].includes(error.operationId) && error.kind === "http" && (error.status === 400 || error.status === 409)) {
    const messages: Readonly<Record<string, string>> = {
      IDEMPOTENCY_KEY_REUSED: "이 등록 요청은 다른 내용으로 이미 처리됐습니다. 목록에서 등록 결과를 확인한 뒤 새 등록을 시작해 주세요.",
      CUSTOMER_TYPE_MISMATCH: "방을 등록할 호스트 고객을 다시 선택해 주세요.",
      ROOM_SCHEDULE_UNVERIFIED: "방의 계약 일정을 확인 중입니다. 보류 사유와 계약을 확인한 뒤 연결해 주세요.",
      SITE_ROOM_ALREADY_LINKED: "선택한 사이트 매물은 다른 운영 방에 연결돼 있습니다. 연결 대상을 다시 확인해 주세요.",
      OPERATING_ROOM_ALREADY_LINKED: "이미 다른 사이트 매물에 연결돼 있습니다. 현재 연결을 해제한 뒤 변경해 주세요.",
      ACCEPTED_PERIOD_OVERLAP: "기존 온라인·오프라인 계약 기간이 겹쳐 연결할 수 없습니다. 계약 일정을 확인해 주세요.",
      LEGACY_CONTRACT_PERIOD_UNVERIFIED: "기존 계약 기간을 확인할 수 없습니다. 일정을 검토한 뒤 연결해 주세요.",
    };
    if (error.code && Object.hasOwn(messages, error.code)) {
      return adminActionFailure(messages[error.code]);
    }
  }

  if (["OPA-03", "OPA-04", "OPA-05"].includes(error.operationId) && error.kind === "http") {
    if (error.status === 409 && error.code === "STUDENT_APPLICATION_STATE_INVALID") {
      return adminActionFailure("접수 상태의 신청만 고객을 연결하거나 이탈 처리할 수 있습니다. 최신 처리 상태를 확인해 주세요.");
    }
    if (error.status === 400 && error.code === "CUSTOMER_TYPE_MISMATCH") {
      return adminActionFailure("입주신청은 게스트 고객에게만 연결할 수 있습니다. 고객 유형을 확인해 주세요.");
    }
  }

  if (error.kind === "http" && error.status === 409 && error.code === "VERSION_CONFLICT" && error.conflict) {
    return { kind: "error", message: "다른 작업자가 수정했습니다. 최신 내용과 입력값을 비교한 뒤 다시 저장해 주세요.", conflict: error.conflict };
  }

  if (error.kind === "http" || error.kind === "refresh") {
    if (error.kind === "http" && (error.status === 400 || error.status === 409)
      && error.operationId.startsWith("ROM-")) {
      switch (error.code) {
        case "ROOM_ADDRESS_VERIFICATION_REQUIRED":
          return adminActionFailure("주소 확인을 완료한 뒤 게시해 주세요.");
        case "ROOM_COORDINATES_REQUIRED":
          return adminActionFailure("건물 좌표를 보완한 뒤 게시해 주세요.");
        case "ROOM_PUBLICATION_NOT_ALLOWED":
          return adminActionFailure("현재 매물 상태에서는 게시할 수 없습니다. 최신 상태를 확인해 주세요.");
        case "ROOM_HIDE_NOT_ALLOWED":
          return adminActionFailure("공개 중인 게시 매물만 숨길 수 있습니다. 최신 상태를 확인해 주세요.");
        case "ROOM_ADMIN_EDIT_NOT_ALLOWED":
          return adminActionFailure("제출된 등록 계약 v2 매물만 주소·메타데이터를 수정할 수 있습니다.");
        case "ROOM_ADDRESS_INCOMPLETE":
          return adminActionFailure("주소 확인에 필요한 주소·시도·시군구와 건물 유형을 보완해 주세요.");
        case "ROOM_ADDRESS_REGION_MISMATCH":
          return adminActionFailure("도로명 또는 지번 주소와 시도·시군구가 일치하도록 보정해 주세요.");
        case "ROOM_ACTIVE_RESERVATIONS_EXIST":
          return adminActionFailure("활성 예약이 있어 삭제할 수 없습니다. 예약 현황을 확인해 주세요.");
        case "ROOM_DELETION_NOT_ALLOWED":
          return adminActionFailure("작성 중인 매물은 관리자에서 삭제할 수 없습니다. 매물 상태를 확인해 주세요.");
        case "ROOM_LAST_PHOTO_REQUIRED":
          return adminActionFailure("매물 사진은 최소 한 장을 유지해야 합니다. 마지막 사진은 삭제할 수 없습니다.");
      }
    }
    if (error.operationId === "RIN-03" && error.status === 409) {
      return adminActionFailure(
        "상태를 저장하지 못했습니다. 최신 상담 상태를 확인한 뒤 다시 시도해 주세요.",
      );
    }
    switch (error.status) {
      case 400:
        return adminActionFailure(STATUS_ACTION_MESSAGES[400]);
      case 401:
        return adminActionFailure(STATUS_ACTION_MESSAGES[401]);
      case 403:
        return adminActionFailure(STATUS_ACTION_MESSAGES[403]);
      case 404:
        return adminActionFailure(STATUS_ACTION_MESSAGES[404]);
      case 409:
        return adminActionFailure(STATUS_ACTION_MESSAGES[409]);
      case 422:
        return adminActionFailure(STATUS_ACTION_MESSAGES[422]);
      default:
        break;
    }
  }
  return adminActionFailure("일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
}
