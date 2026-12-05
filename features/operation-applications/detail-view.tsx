import Link from "next/link";
import type { StudentApplicationDetail } from "@/lib/api/operation-schemas";
import { DefinitionList } from "@/components/ui/definition-list";
import { Section, linkClass } from "@/features/operation/ui";
import { customerHref, roomHref } from "@/features/operation/query-state";
import {
  dateTime,
  contractStates,
  lifecycleLabels,
  label,
} from "@/features/operation/presentation";
import {
  processingLabels,
  applicationLinkLabels,
  safePhotoHref,
} from "./models";

import { contractHref } from "@/features/operation-contracts/models";
export function ApplicationDetails({
  application: a,
}: {
  readonly application: StudentApplicationDetail;
}) {
  return (
    <div className="grid gap-6">
      <Section title="신청 정보">
        <DefinitionList
          items={[
            { label: "신청자", value: a.applicantName },
            { label: "연락처", value: a.phone },
            { label: "이메일", value: a.email ?? "미입력" },
            { label: "접수일", value: dateTime(a.submittedAt) },
            { label: "접수 출처", value: a.source },
            { label: "접수 ID", value: a.submissionId },
            { label: "처리 상태", value: processingLabels[a.processingStatus] },
            {
              label: "고객 연결 상태",
              value: applicationLinkLabels[a.linkStatus],
            },
            {
              label: "연결 고객",
              value: a.customer ? (
                <Link className={linkClass} href={customerHref(a.customer.id)}>
                  {a.customer.name} · {a.customer.phone}
                </Link>
              ) : (
                "없음"
              ),
            },
            { label: "보호자 연락처", value: a.guardianPhone ?? "미입력" },
            { label: "보호자 관계", value: a.guardianRelation ?? "미입력" },
            { label: "학교", value: a.school ?? "미입력" },
            { label: "유입 경로", value: a.acquisitionSource ?? "미입력" },
            { label: "동의 버전", value: a.consentVersion ?? "미입력" },
            {
              label: "처리일",
              value: a.decidedAt ? dateTime(a.decidedAt) : "미처리",
            },
            { label: "이탈 사유", value: a.closedReason ?? "없음" },
          ]}
        />
      </Section>
      <Section title="사진 자료">
        <p className="text-compact text-ink-subtle">
          외부 자료는 링크를 눌러 확인합니다.
        </p>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["사진", a.photoUrl],
              ["사진 폴더", a.photoFolderUrl],
            ] as const
          ).map(([title, url]) => {
            const href = safePhotoHref(url);
            return href ? (
              <a
                key={title}
                className={linkClass}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {title} 열기 (새 창)
              </a>
            ) : (
              <span key={title}>
                {title}: {url ? "안전한 HTTPS 주소 확인 필요" : "없음"}
              </span>
            );
          })}
        </div>
      </Section>
      {a.contract && (
        <Section title="확정 계약 요약">
          <DefinitionList
            items={[
              {
                label: "계약 ID",
                value: (
                  <Link
                    className={linkClass}
                    href={contractHref(a.contract.id)}
                  >
                    {a.contract.id}
                  </Link>
                ),
              },
              {
                label: "상태",
                value: `${label(a.contract.state, contractStates)} · ${label(a.contract.lifecycle, lifecycleLabels)}`,
              },
              {
                label: "계약 기간",
                value: `${a.contract.startDate} ~ ${a.contract.plannedEndDate}`,
              },
              {
                label: "운영 방",
                value: a.contract.operatingRoom ? (
                  <Link
                    className={linkClass}
                    href={roomHref(a.contract.operatingRoom.id)}
                  >
                    {a.contract.operatingRoom.name}
                  </Link>
                ) : (
                  "미확인"
                ),
              },
            ]}
          />
        </Section>
      )}
      <Section title="원본 신청 답변">
        <p className="text-compact text-ink-subtle">
          접수된 원본입니다. 아래 정정값과 다를 수 있으며 원본 답변은 수정하지
          않습니다.
        </p>
        {Object.keys(a.answers).length ? (
          <DefinitionList
            items={Object.entries(a.answers).map(([key, value]) => ({
              label:
                typeof a.labels[key] === "string"
                  ? `${a.labels[key]} (${key})`
                  : key,
              value:
                typeof value === "string" ? (
                  <span className="whitespace-pre-wrap">{value}</span>
                ) : (
                  <pre className="whitespace-pre-wrap break-words text-compact">
                    {JSON.stringify(value, null, 2)}
                  </pre>
                ),
            }))}
          />
        ) : (
          <p>답변이 없습니다.</p>
        )}
      </Section>
    </div>
  );
}
