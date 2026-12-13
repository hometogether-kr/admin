import type {
  HouseStructure,
  OperatingRoom,
} from "@/lib/api/operation-schemas";
import { plannedEndDateFor } from "./contract-period";
import { amountFields, type AmountField, type AmountMode } from "./models";

export const houseStructureLabels: Record<HouseStructure, string> = {
  villa: "빌라",
  detachedHouse: "단독주택",
  apartment: "아파트",
};
export type PeriodMode = "months" | "date";
export type TermsDraft = {
  periodMode: PeriodMode;
  startDate: string;
  durationMonths: string;
  plannedEndDate: string;
  signedOn: string;
  houseStructure: HouseStructure | "";
  modes: Record<AmountField, AmountMode>;
  amounts: Record<AmountField, string>;
};
const each = <T>(value: T) =>
  Object.fromEntries(amountFields.map((field) => [field, value])) as Record<
    AmountField,
    T
  >;
export const emptyTerms = (): TermsDraft => ({
  periodMode: "months",
  startDate: "",
  durationMonths: "",
  plannedEndDate: "",
  signedOn: "",
  houseStructure: "",
  modes: each<AmountMode>("default"),
  amounts: each(""),
});
// 확정 월세는 방 기본값으로 대신할 수 없어 값을 채워 보여주고 그대로 전송한다.
export function confirmationTerms(
  room: Pick<OperatingRoom, "monthlyRentKrw">,
): TermsDraft {
  const draft = emptyTerms();
  return {
    ...draft,
    modes: { ...draft.modes, monthlyRentKrw: "custom" },
    amounts: {
      ...draft.amounts,
      monthlyRentKrw: room.monthlyRentKrw ? String(room.monthlyRentKrw) : "",
    },
  };
}
const parseMonths = (value: unknown) =>
  typeof value === "string" && /^\d{1,2}$/.test(value) ? Number(value) : NaN;
export const draftEndDate = (
  draft: Pick<
    TermsDraft,
    "periodMode" | "startDate" | "durationMonths" | "plannedEndDate"
  >,
): string | null =>
  draft.periodMode === "months"
    ? plannedEndDateFor(draft.startDate, parseMonths(draft.durationMonths))
    : draft.plannedEndDate || null;
// 개월 수와 계산한 종료일을 함께 보내 화면에서 확인한 기간과 API 계산이 다르면 저장되지 않게 한다.
export function periodBody(data: FormData) {
  const startDate = data.get("startDate");
  if (data.get("periodMode") !== "months")
    return { startDate, plannedEndDate: data.get("plannedEndDate") };
  const durationMonths = parseMonths(data.get("durationMonths"));
  return {
    startDate,
    durationMonths,
    plannedEndDate: plannedEndDateFor(String(startDate ?? ""), durationMonths),
  };
}
// "방 기본값"으로 저장될 보증금. 월세 입력을 아직 알 수 없으면 undefined.
export function depositPreview(
  room: OperatingRoom,
  draft: Pick<TermsDraft, "modes" | "amounts">,
): number | null | undefined {
  if (!room.depositAuto) return room.depositKrw;
  const mode = draft.modes.monthlyRentKrw;
  if (mode === "none") return null;
  if (mode === "default")
    return room.monthlyRentKrw === null ? null : room.monthlyRentKrw * 2;
  const value = draft.amounts.monthlyRentKrw.trim();
  return /^\d{1,10}$/.test(value) ? Number(value) * 2 : undefined;
}
