import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { money } from "@/features/operation/presentation";
import type { OperatingRoom } from "@/lib/api/operation-schemas";
import {
  amountFields,
  amountLabels,
  type AmountField,
  type AmountMode,
} from "./models";
import { CONTRACT_MONTHS_MAX } from "./contract-period";
import {
  depositPreview,
  draftEndDate,
  houseStructureLabels,
  type PeriodMode,
  type TermsDraft,
} from "./terms";

const depositText = (room: OperatingRoom, draft: TermsDraft) => {
  const amount = depositPreview(room, draft);
  return amount === undefined ? "월세 입력 후 계산" : money(amount);
};
function defaultText(
  room: OperatingRoom,
  draft: TermsDraft,
  field: AmountField,
) {
  return field === "depositKrw" && room.depositAuto
    ? `자동 보증금 · 계약 월세의 2배 (${depositText(room, draft)})`
    : `방 기본값 ${money(room[field])}`;
}
export function TermsFields({
  room,
  draft,
  onChange,
  disabled,
  minStartDate,
  confirmation = false,
}: {
  readonly room: OperatingRoom;
  readonly draft: TermsDraft;
  readonly onChange: (draft: TermsDraft) => void;
  readonly disabled: boolean;
  readonly minStartDate?: string;
  // 신청 확정: 개월 수·월세·체결일·건물 구조가 모두 필수다.
  readonly confirmation?: boolean;
}) {
  const endDate = draftEndDate(draft);
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          id="contract-start"
          label="입주일"
          type="date"
          name="startDate"
          min={minStartDate}
          value={draft.startDate}
          onChange={(e) => onChange({ ...draft, startDate: e.target.value })}
          required
          disabled={disabled}
        />
        {confirmation ? (
          <input type="hidden" name="periodMode" value="months" />
        ) : (
          <Select
            id="contract-period-mode"
            label="퇴실일 입력 방식"
            name="periodMode"
            value={draft.periodMode}
            onChange={(e) =>
              onChange({ ...draft, periodMode: e.target.value as PeriodMode })
            }
            disabled={disabled}
            options={[
              { value: "months", label: "개월 수로 계산" },
              { value: "date", label: "예정 퇴실일 직접 입력" },
            ]}
          />
        )}
        {draft.periodMode === "months" ? (
          <>
            <Input
              id="contract-months"
              label="계약 개월 수"
              type="number"
              name="durationMonths"
              min={1}
              max={CONTRACT_MONTHS_MAX}
              step={1}
              value={draft.durationMonths}
              onChange={(e) =>
                onChange({ ...draft, durationMonths: e.target.value })
              }
              required
              disabled={disabled}
              hint={`1~${CONTRACT_MONTHS_MAX}개월`}
            />
            <p className="self-center" aria-live="polite">
              예정 퇴실일 (마지막 거주일 포함):{" "}
              {endDate ?? "입주일과 개월 수를 입력해 주세요."}
            </p>
          </>
        ) : (
          <Input
            id="contract-end"
            label="예정 퇴실일 (마지막 거주일 포함)"
            type="date"
            name="plannedEndDate"
            value={draft.plannedEndDate}
            onChange={(e) =>
              onChange({ ...draft, plannedEndDate: e.target.value })
            }
            min={draft.startDate || undefined}
            required
            disabled={disabled}
          />
        )}
      </div>
      {confirmation && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            id="contract-signed-on"
            label="계약 체결일"
            type="date"
            name="signedOn"
            value={draft.signedOn}
            onChange={(e) => onChange({ ...draft, signedOn: e.target.value })}
            required
            disabled={disabled}
          />
          <Select
            id="contract-house-structure"
            label="계약서 건물 구조"
            name="houseStructure"
            value={draft.houseStructure}
            onChange={(e) =>
              onChange({
                ...draft,
                houseStructure: e.target.value as TermsDraft["houseStructure"],
              })
            }
            required
            disabled={disabled}
            options={[
              { value: "", label: "선택해 주세요", disabled: true },
              ...Object.entries(houseStructureLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </div>
      )}
      <p className="text-compact text-ink-subtle">
        금액은 원 단위입니다. 방 기본값은 등록 시점의 값을 적용합니다. 자동
        보증금 방은 이 계약 월세의 2배를 저장합니다. 계약 금액을 고정하려면 직접
        입력을 선택해 주세요.
      </p>
      {amountFields.map((field) => (
        <div key={field} className="grid gap-3 sm:grid-cols-2">
          {confirmation && field === "monthlyRentKrw" ? (
            <input type="hidden" name={`${field}Mode`} value="custom" />
          ) : (
            <Select
              id={`contract-${field}-mode`}
              label={`${amountLabels[field]} 적용 방식`}
              name={`${field}Mode`}
              value={draft.modes[field]}
              onChange={(e) =>
                onChange({
                  ...draft,
                  modes: {
                    ...draft.modes,
                    [field]: e.target.value as AmountMode,
                  },
                })
              }
              disabled={disabled}
              options={[
                {
                  value: "default",
                  label:
                    field === "depositKrw" && room.depositAuto
                      ? `자동 보증금 사용 (${depositText(room, draft)})`
                      : `방 기본값 사용 (${money(room[field])})`,
                },
                { value: "custom", label: "계약 금액 직접 입력" },
                { value: "none", label: "미입력 (null)" },
              ]}
            />
          )}
          {draft.modes[field] === "custom" ? (
            <Input
              id={`contract-${field}`}
              label={`${amountLabels[field]} (원)`}
              name={field}
              value={draft.amounts[field]}
              onChange={(e) =>
                onChange({
                  ...draft,
                  amounts: { ...draft.amounts, [field]: e.target.value },
                })
              }
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={10}
              required
              disabled={disabled}
              hint={
                confirmation && field === "monthlyRentKrw"
                  ? "필수 · 1~100,000,000원의 정수"
                  : "0~1,000,000,000원의 정수"
              }
            />
          ) : (
            <p className="self-center">
              {draft.modes[field] === "none"
                ? "금액 미입력으로 등록합니다."
                : defaultText(room, draft, field)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
export function TermsSummary({
  room,
  draft,
  confirmation = false,
}: {
  readonly room: OperatingRoom;
  readonly draft: TermsDraft;
  readonly confirmation?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <p>
        계약 기간: {draft.startDate || "미입력"} ~{" "}
        {draftEndDate(draft) ?? "미입력"} (퇴실일 포함
        {draft.periodMode === "months" && draft.durationMonths
          ? `, ${draft.durationMonths}개월`
          : ""}
        )
      </p>
      {confirmation && (
        <p>
          체결일: {draft.signedOn || "미입력"} · 건물 구조:{" "}
          {draft.houseStructure
            ? houseStructureLabels[draft.houseStructure]
            : "미입력"}
        </p>
      )}
      {amountFields.map((f) => (
        <p key={f}>
          {amountLabels[f]}:{" "}
          {draft.modes[f] === "default"
            ? `${defaultText(room, draft, f)} · 등록 시점 적용`
            : draft.modes[f] === "none"
              ? "미입력"
              : `${draft.amounts[f] || "미입력"}원`}
        </p>
      ))}
      <p className="font-semibold">
        확정하면 겹치는 미수락 온라인 요청이 자동 취소될 수 있습니다.
      </p>
    </div>
  );
}
