import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { formatHostConsultationDateTime as formatTime } from "@/features/host-consultations/presentation";
import { KarrotControls } from "@/features/karrot/controls";
import { listPath, detailPath, karrotDetail } from "@/features/karrot/schema";
import { readAdminApi } from "@/lib/api/client";
import { AdminApiError } from "@/lib/api/errors";

const states = {
  queued: "발송 대기", sending: "발송 중", pending: "결과 확인 중",
  delivered: "발송 성공", failed: "발송 실패", unknown: "확인 필요", excluded: "발송 제외",
};
const reasons = {
  disabled: "발송 비활성", invalid_contact: "고객 정보 확인 필요",
  duplicate: "24시간 내 재신청", completed: "이미 상담 완료",
};

export default async function KarrotDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const item = await readAdminApi({
    operationId: "KRT-02", pathParameters: { id }, responseSchema: karrotDetail, returnTo: detailPath(id),
  }).catch((error: unknown) => {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    throw error;
  });
  const phone = item.phone.replace(/^(010)(\d{4})(\d{4})$/, "$1-$2-$3");
  const panel = "grid gap-4 rounded-panel border border-line bg-surface p-5";
  return (
    <div className="grid max-w-4xl gap-5">
      <PageHeader title="당근 상담 상세" eyebrow={<Link className="admin-focus text-brand" href={listPath}>당근 상담 목록</Link>} />
      <dl className={panel + " sm:grid-cols-3"}>
        <div><dt className="text-label text-ink-subtle">이름</dt><dd>{item.name || "미입력"}</dd></div>
        <div><dt className="text-label text-ink-subtle">연락처</dt>
          <dd>{phone ? <a className="admin-focus text-brand" href={"tel:" + item.phone}>{phone}</a> : "미입력"}</dd>
        </div>
        <div><dt className="text-label text-ink-subtle">신청 일시</dt><dd>{formatTime(item.submittedAt)}</dd></div>
      </dl>
      <section className={panel}>
        <h2 className="font-semibold text-ink-strong">리드폼 응답 내용</h2>
        <dl className="grid gap-3 text-body">
          {item.answers.map(({ questionId, question, answer }) => (
            <div className="grid gap-1 sm:grid-cols-2" key={questionId}>
              <dt className="text-ink-subtle">{question}</dt>
              <dd className="whitespace-pre-wrap break-words">{(Array.isArray(answer) ? answer.join(", ") : answer) || "미응답"}</dd>
            </div>
          ))}
        </dl>
        {!item.answers.length && <p>응답 없음</p>}
      </section>
      <section className={panel}>
        <h2 className="font-semibold text-ink-strong">알림톡 발송 내역</h2>
        {(["received", "completed"] as const).map((kind) => {
          const record = item.deliveries.find((entry) => entry.kind === kind);
          return (
            <div key={kind} className="grid gap-1 text-body sm:grid-cols-3">
              <span>{kind === "received" ? "상담 신청 완료" : "전화 상담 완료"}</span>
              <span className={record?.state === "failed" ? "text-negative" : ""}>
                {record ? states[record.state] : "미발송"}{record?.reason && " · " + reasons[record.reason]}
              </span>
              {record && <time className="text-ink-subtle" dateTime={record.updatedAt}>{formatTime(record.updatedAt)}</time>}
            </div>
          );
        })}
      </section>
      <KarrotControls key={item.id} id={id} name={item.name} phone={phone} completed={item.completed}
        version={item.version} memo={item.memo}
        processing={item.deliveries.some(({ state }) => ["queued", "sending", "pending"].includes(state))} />
    </div>
  );
}
