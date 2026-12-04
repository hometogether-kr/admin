import type { AdminDataActionResult } from "@/lib/actions/result";
import type { OperatingRoom } from "@/lib/api/operation-schemas";
export type RoomLinkResult = AdminDataActionResult<OperatingRoom>;
export type ConflictAcceptance = {
  readonly result: RoomLinkResult;
  readonly version: number;
} | null;
export function roomLinkState(
  room: OperatingRoom,
  result: RoomLinkResult,
  acceptance: ConflictAcceptance,
) {
  const conflicted =
    result.kind === "error" && result.conflict?.target === "room";
  const snapshot =
    result.kind === "success"
      ? result.data
      : result.kind === "error" && result.conflict?.target === "room"
        ? result.conflict.current
        : room;
  const current = snapshot.version >= room.version ? snapshot : room;
  const needsAcknowledgment = Boolean(
    conflicted &&
    !(acceptance?.result === result && acceptance.version === current.version),
  );
  return {
    current,
    conflicted: Boolean(conflicted),
    needsAcknowledgment,
    canConfirm:
      !current.scheduleHold.active &&
      current.link.status !== "confirmed" &&
      current.version < 2_147_483_647,
  };
}
