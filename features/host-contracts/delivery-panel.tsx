import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ContractCommandForm } from "./command-form";
import { timestamp } from "./models";
import type { HostContractDetail, DeliveryStatus } from "./schemas";
export function ContractDeliveryPanel({
  contract,
  delivery,
}: {
  contract: HostContractDetail;
  delivery: DeliveryStatus;
}) {
  const notice = delivery.latest;
  const busy =
    notice !== null &&
    ["queued", "running", "retry"].includes(notice.jobStatus);
  const label = !notice
    ? "발송 이력 없음"
    : notice.jobStatus === "cancelled"
      ? "발송 취소"
      : notice.jobStatus === "needs_attention"
        ? "관리자 확인 필요"
        : notice.state === "delivered"
          ? "전달 완료"
          : notice.state === "accepted"
            ? "발송 접수 · 전달 결과 확인 중"
            : notice.state === "sending"
              ? "발송 처리 중"
              : notice.jobStatus === "retry"
                ? "실패 · 알림톡 재시도 대기"
                : "발송 대기";
  const buttonLabel =
    contract.status === "completed"
      ? "PDF 사본 안내 재발송"
      : notice
        ? "계약 링크 재발송"
        : "계약 시작 링크 발송";
  return (
    <section aria-label="계약 알림톡 발송" className="grid gap-4">
      <div className="grid gap-3 rounded-panel border border-line bg-surface p-5">
        <h2 className="text-section font-semibold text-ink-strong">
          홈투게더 알림톡
        </h2>
        <div>
          <Badge
            variant={
              notice?.state === "delivered"
                ? "success"
                : notice?.jobStatus === "needs_attention"
                  ? "warning"
                  : "info"
            }
          >
            {label}
          </Badge>
        </div>
        {!delivery.ready ? (
          <Alert>
            발송 설정·템플릿 승인 또는 연결 화면 준비가 완료되면 활성화됩니다.
            현재 자동 발송과 수동 발송을 사용할 수 없습니다.
          </Alert>
        ) : null}
        {notice ? (
          <dl className="grid gap-3 text-body sm:grid-cols-3">
            <div>
              <dt className="text-ink-subtle">최근 요청</dt>
              <dd>{timestamp(notice.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-ink-subtle">시도 횟수</dt>
              <dd>{notice.attempts} / 5</dd>
            </div>
            <div>
              <dt className="text-ink-subtle">링크 만료</dt>
              <dd>{timestamp(notice.expiresAt)}</dd>
            </div>
          </dl>
        ) : null}
        {notice?.errorCode === "NHN_RESULT_UNKNOWN" ||
        notice?.errorCode === "NHN_RECEIPT_UNRESOLVED" ? (
          <Alert variant="warning">
            전달 결과가 불명확하여 자동 재발송을 중단했습니다. 수신 여부를 먼저
            확인한 뒤 새 링크로 재발송해 주세요.
          </Alert>
        ) : notice?.jobStatus === "needs_attention" ? (
          <Alert variant="warning">
            발송을 완료하지 못했습니다. 설정과 수신 정보를 확인한 뒤 새 링크를
            발급해 주세요.
          </Alert>
        ) : null}
        <p className="text-body text-ink-subtle">
          SMS로 대체하지 않습니다. 명확한 발송 실패는 알림톡으로 최대 5회
          재시도합니다. PDF 사본 안내는 새 PDF 보관 완료 후 자동 등록됩니다.
        </p>
      </div>
      {contract.status !== "closed" ? (
        <ContractCommandForm
          contract={contract}
          kind="notice"
          noticeLabel={buttonLabel}
          noticeDisabled={
            !delivery.ready ||
            busy ||
            (contract.status === "in_progress" &&
              !contract.templateVersionId) ||
            (contract.status === "completed" && contract.pdfStatus !== "ready")
          }
        />
      ) : null}
    </section>
  );
}
