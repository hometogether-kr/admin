export const ROOM_INTAKE_LIST_PATH = "/host-consultations/room-intakes";
export const ROOM_INTAKE_MAX_PAGE_SIZE = 50;
export const ROOM_INTAKE_MAX_VERSION = 2_147_483_647;
export const ROOM_INTAKE_STATUSES = ["pending", "contacted", "closed"] as const;

export type RoomIntakeStatus = (typeof ROOM_INTAKE_STATUSES)[number];

export function roomIntakeDetailHref(id: string): string {
  return `${ROOM_INTAKE_LIST_PATH}/${id}`;
}
