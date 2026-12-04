export const customerStatuses: Readonly<Record<string, string>> = {
  inquiry: "문의",
  visit_reserved: "방문 예약",
  room_registered: "방 등록",
  residing: "거주 중",
  contract_ended: "계약 종료",
  early_departure: "중도 퇴실",
  direct_trade: "직거래",
  churned: "이탈",
};
export const linkStatuses = {
  unlinked: "미연결",
  review: "검토 중",
  confirmed: "연결 확정",
} as const;
export const lifecycleLabels: Readonly<Record<string, string>> = {
  upcoming: "예정",
  residing: "기간 중",
  ended: "기간 종료",
};
export const contractStates: Readonly<Record<string, string>> = {
  confirmed: "확정",
  cancelled: "취소",
  ended: "정상 종료",
  early_terminated: "중도 종료",
  upcoming: "예정",
  residing: "거주 중",
  received: "접수",
  contracted: "계약 확정",
  closed: "이탈",
  agreementInProgress: "계약 진행",
  AGREEMENT_IN_PROGRESS: "계약 진행",
  PREPARING_MOVE_IN: "입주 준비",
  ACTIVE: "거주 중",
  ENDED: "종료",
  completed: "서명 완료",
};
export const money = (value: number | null) =>
  value === null ? "미입력" : `${value.toLocaleString("ko-KR")}원`;
export const label = (
  value: string,
  labels: Readonly<Record<string, string>>,
) => labels[value] ?? value;
export const dateTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
export const holdReason = (reason: string | null) =>
  reason === "CRM_IMPORT_PERIOD_OVERLAP"
    ? "이관 계약 기간 겹침 검토 중"
    : reason === "CRM_IMPORT_CONTRACT_UNVERIFIED"
      ? "이관 계약 확인 필요"
      : "일정 확인 필요";
