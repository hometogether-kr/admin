import type { BadgeVariant } from "@/components/ui/badge";
import { formatHostConsultationDateTime } from "@/features/host-consultations/presentation";
import { ROOM_INTAKE_STATUSES, type RoomIntakeStatus } from "./constants";

export { formatHostConsultationDateTime as formatRoomIntakeDateTime };

export const ROOM_INTAKE_STATUS_META = {
  pending: { label: "미상담", variant: "warning" },
  contacted: { label: "연락함", variant: "info" },
  closed: { label: "상담 종료", variant: "neutral" },
} as const satisfies Record<
  RoomIntakeStatus,
  { label: string; variant: BadgeVariant }
>;

export const ROOM_INTAKE_STATUS_OPTIONS = ROOM_INTAKE_STATUSES.map((value) => ({
  label: ROOM_INTAKE_STATUS_META[value].label,
  value,
}));

export const ROOM_INTAKE_OPTION_LABELS = {
  bed: "침대",
  desk: "책상",
  chair: "의자",
  airConditioner: "에어컨",
  wifi: "와이파이",
  wardrobe: "옷장",
  doorLock: "도어락",
  none: "없음",
} as const;

export const ROOM_INTAKE_FACILITY_LABELS = {
  available: "사용 가능",
  negotiable: "협의 가능",
  unavailable: "사용 불가",
} as const;

const WON_FORMATTER = new Intl.NumberFormat("ko-KR");

export function formatRoomIntakePrice(
  price: { kind: "amount"; amountKrw: number } | { kind: "none" | "undecided" },
): string {
  switch (price.kind) {
    case "amount":
      return `${WON_FORMATTER.format(price.amountKrw)}원`;
    case "none":
      return "없음";
    case "undecided":
      return "상담 후 결정";
  }
}
