import { z } from "zod";
const amount = z
  .string()
  .regex(/^(0|[1-9]\d*)$/, "원 단위 정수를 입력해 주세요.")
  .transform(Number)
  .pipe(z.number().int().min(0).max(2147483647));
const terms = z.string().trim().max(10000);
export const createInputSchema = z.object({
  registeredPhone: z
    .string()
    .transform((v) => v.replaceAll("-", ""))
    .pipe(z.string().regex(/^010\d{8}$/)),
  monthlyRentKrw: amount,
  depositKrw: amount,
  specialTerms: terms,
});
export const conditionsInputSchema = z.object({
  monthlyRentKrw: amount,
  depositKrw: amount,
  specialTerms: terms,
  templateVersionId: z.uuid(),
});
export const commandInputSchema = z.object({
  id: z.uuid(),
  expectedVersion: z.coerce.number().int().min(1).max(2147483647),
  requestKey: z.uuid(),
});
export type ListQuery = {
  page: number;
  limit: number;
  status?: "in_progress" | "completed" | "closed";
};
export function parseListQuery(
  input: Record<string, string | string[] | undefined>,
): ListQuery {
  const page =
    typeof input.page === "string" && /^[1-9]\d{0,5}$/.test(input.page)
      ? Number(input.page)
      : 1;
  const status = z
    .enum(["in_progress", "completed", "closed"])
    .safeParse(input.status);
  return {
    page,
    limit: 20,
    ...(status.success ? { status: status.data } : {}),
  };
}
export const listHref = (query: ListQuery, page = query.page) =>
  `/host-contracts?${new URLSearchParams({ page: String(page), ...(query.status ? { status: query.status } : {}) })}`;
export function stageLabel(c: {
  status: string;
  inputVersion: number;
  currentDocumentVersion: number | null;
  pdfStatus: string;
}) {
  if (c.status === "closed") return "진행 종료";
  if (c.status === "completed")
    return c.pdfStatus === "ready"
      ? "체결 완료"
      : c.pdfStatus === "needs_attention"
        ? "체결 완료 · PDF 확인 필요"
        : "체결 완료 · PDF 준비 중";
  return c.currentDocumentVersion !== null
    ? "문자 서명 대기"
    : c.inputVersion > 0
      ? "계약서 생성 대기"
      : "집주인 정보 입력 대기";
}
export const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
export const timestamp = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

export function commandRequestKey(
  previous: { version: number; key: string } | null,
  version: number,
  generate: () => string,
): { version: number; key: string } {
  return previous?.version === version
    ? previous
    : { version, key: generate() };
}

const contractDateSchema = z.union([
  z.iso.date(),
  z.iso.datetime({ offset: true }),
]);
function contractDate(value: string | null): string {
  const parsed = contractDateSchema.safeParse(value);
  // Contract dates are calendar dates, not instants to convert to another timezone.
  return parsed.success ? parsed.data.slice(0, 10) : "—";
}

export function contractPeriod(
  startDate: string | null,
  endDate: string | null,
): string {
  if (startDate === null && endDate === null) return "최초 계약서 생성 시 확정";
  return `${contractDate(startDate)} ~ ${contractDate(endDate)}`;
}
