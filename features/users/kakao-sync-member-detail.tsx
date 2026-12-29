import Link from "next/link";
import { DefinitionList } from "@/components/ui/definition-list";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TableShell } from "@/components/ui/table-shell";
import { customerHref } from "@/features/operation/query-state";
import { linkClass, Section } from "@/features/operation/ui";
import { CopyableUserId } from "./copyable-user-id";
import { displayOptionalText, formatUserDateTime } from "./formatters";
import {
  correctMemberAction,
  deleteMemberGenderAction,
  unlinkMemberCustomerAction,
} from "./kakao-sync-actions";
import type { MemberDetail } from "./kakao-sync-contracts";
import { MemberActionForm } from "./member-action-form";

const checks = {
  MISSING: "미확인",
  MATCHED: "일치",
  DIFFERENT: "불일치",
} as const;
const decisions = {
  AGREED: "동의",
  DECLINED: "미동의",
  WITHDRAWN: "철회",
} as const;
const consentNames: Readonly<Record<string, string>> = {
  termsOfService: "서비스 이용약관",
  privacyCollection: "개인정보 수집·이용",
  locationBasedServiceTerms: "위치기반 서비스 이용약관",
  marketingOptIn: "마케팅 정보 수신",
  name: "이름",
  account_email: "카카오계정 이메일",
  phone_number: "카카오계정 전화번호",
  age_range: "연령대",
  birthday: "생일",
  birthyear: "출생연도",
  gender: "성별",
};
const evidenceKinds: Readonly<Record<string, string>> = {
  SERVICE_TERM: "서비스 약관",
  PROVIDER_SCOPE: "카카오 정보 제공",
  OPTIONAL_PROFILE: "선택 프로필",
};

const date = (value: string | null) =>
  value ? formatUserDateTime(value) : "—";
const check = (value: boolean | null, yes: string, no: string) =>
  value === null ? "미확인" : value ? yes : no;

export function KakaoSyncMemberDetail({
  user,
}: {
  readonly user: MemberDetail;
}) {
  return (
    <>
      <Section title="서비스 회원정보">
        <DefinitionList
          items={[
            { label: "회원번호", value: <CopyableUserId value={user.id} /> },
            { label: "이름", value: displayOptionalText(user.name) },
            { label: "이메일", value: displayOptionalText(user.email) },
            { label: "전화번호", value: displayOptionalText(user.phone) },
            { label: "최초 가입일", value: date(user.joinedAt) },
            { label: "카카오싱크 연결일", value: date(user.connectedAt) },
          ]}
        />
      </Section>
      <Section title="카카오 제공 정보 확인">
        <DefinitionList
          items={[
            { label: "마지막 확인", value: date(user.checkedAt) },
            { label: "확인된 정책 버전", value: user.policyVersion ?? "—" },
            {
              label: "제공 동의 항목",
              value:
                user.grantedScopes
                  ?.map((scope) => consentNames[scope] ?? scope)
                  .join(", ") || "—",
            },
            { label: "이름", value: checks[user.nameCheck] },
            { label: "이메일", value: checks[user.emailCheck] },
            {
              label: "이메일 유효 여부",
              value: check(user.emailValid, "유효", "유효하지 않음"),
            },
            {
              label: "이메일 인증 상태",
              value: check(user.emailVerified, "인증 완료", "미인증"),
            },
            { label: "전화번호", value: checks[user.phoneCheck] },
            {
              label: "연령 확인",
              value: user.ageCheckedAt
                ? `확인 완료 · ${date(user.ageCheckedAt)}`
                : "미확인",
            },
            { label: "출생연도", value: user.birthYear ?? "—" },
            {
              label: "성별",
              value: user.gender
                ? ({ female: "여성", male: "남성" } as const)[user.gender]
                : "—",
            },
          ]}
        />
      </Section>
      <Section title="서비스 동의 이력">
        <TableShell
          caption="서비스 동의 이력"
          columns={[
            { key: "term", label: "약관" },
            { key: "version", label: "버전" },
            { key: "required", label: "구분" },
            { key: "decision", label: "상태" },
            { key: "date", label: "일시" },
          ]}
          rows={user.consents.map((item, index) => ({
            key: `${item.key}-${item.recordedAt}-${index}`,
            cells: [
              consentNames[item.key] ?? item.key,
              item.version,
              item.required ? "필수" : "선택",
              item.agreed ? "동의" : "미동의",
              date(item.agreedAt ?? item.recordedAt),
            ],
          }))}
        />
      </Section>
      <Section title="카카오싱크 동의 확인 이력">
        <TableShell
          caption="카카오싱크 동의 확인 이력"
          columns={[
            { key: "type", label: "구분" },
            { key: "item", label: "항목" },
            { key: "version", label: "버전" },
            { key: "decision", label: "상태" },
            { key: "date", label: "일시" },
          ]}
          rows={user.evidence.map((item, index) => ({
            key: `${item.kind}-${item.key}-${item.observedAt}-${index}`,
            cells: [
              evidenceKinds[item.kind] ?? item.kind,
              consentNames[item.key] ?? item.key,
              item.version,
              decisions[item.decision],
              date(item.occurredAt),
            ],
          }))}
        />
      </Section>
      <Section title="회원 정보 정정">
        <MemberActionForm
          action={correctMemberAction}
          submitLabel="회원 정보 정정"
        >
          <input type="hidden" name="userId" value={user.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id="member-correction-reason"
              name="reason"
              label="정정 사유"
              required
              defaultValue=""
              options={[
                { value: "", label: "사유 선택", disabled: true },
                { value: "MEMBER_CORRECTION", label: "회원 정정 요청" },
                { value: "IDENTITY_REVIEW", label: "본인 확인 후 정정" },
              ]}
            />
            <Input
              id="member-verification-id"
              name="verificationId"
              label="본인 확인 기록 ID"
              required
              hint="확인에 사용한 기록의 UUID를 입력해 주세요."
            />
            <Input
              id="member-new-name"
              name="name"
              label="새 이름"
              maxLength={100}
            />
            <Input
              id="member-new-email"
              name="email"
              label="새 이메일"
              maxLength={320}
              type="email"
            />
            <Input
              id="member-new-phone"
              name="phone"
              label="새 전화번호"
              maxLength={32}
              type="tel"
              hint="국가번호를 포함해 주세요. 예: +821012345678"
            />
          </div>
          <p className="text-compact text-ink-subtle">
            변경할 항목만 입력해 주세요.
          </p>
        </MemberActionForm>
      </Section>
      <Section title="회원 요청에 따른 성별 삭제">
        <MemberActionForm
          action={deleteMemberGenderAction}
          submitLabel="성별 정보 삭제"
          variant="destructive"
        >
          <input type="hidden" name="userId" value={user.id} />
          <Input
            id="member-privacy-request-id"
            name="requestId"
            label="회원의 삭제 요청 기록 ID"
            required
            hint="회원 요청 기록의 UUID를 입력해 주세요."
          />
        </MemberActionForm>
      </Section>
      <Section title="연결된 운영 고객">
        {user.operatingCustomerLinks.length === 0 ? (
          <p className="text-body text-ink-subtle">
            연결된 운영 고객이 없습니다.
          </p>
        ) : (
          user.operatingCustomerLinks.map((link) => (
            <MemberActionForm
              key={link.id}
              action={unlinkMemberCustomerAction}
              submitLabel="연결 해제"
              variant="destructive"
            >
              <input type="hidden" name="linkId" value={link.id} />
              <input type="hidden" name="userId" value={user.id} />
              <Link className={linkClass} href={customerHref(link.customerId)}>
                운영 고객 상세 보기
              </Link>
              <p className="text-compact text-ink-subtle">
                {date(link.approvedAt)} 연결
              </p>
              <Select
                id={`member-unlink-reason-${link.id}`}
                name="reason"
                label="해제 사유"
                required
                defaultValue=""
                options={[
                  { value: "", label: "사유 선택", disabled: true },
                  { value: "INCORRECT_MATCH", label: "잘못 연결됨" },
                  { value: "MEMBER_REQUEST", label: "회원 요청" },
                ]}
              />
            </MemberActionForm>
          ))
        )}
      </Section>
    </>
  );
}
