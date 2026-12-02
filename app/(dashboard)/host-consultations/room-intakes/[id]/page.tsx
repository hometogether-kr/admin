import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import {
  ROOM_INTAKE_LIST_PATH,
  roomIntakeDetailHref,
} from "@/features/room-intakes/constants";
import { RoomIntakeDetailView } from "@/features/room-intakes/detail";
import { readRoomIntake } from "@/features/room-intakes/queries";
import { roomIntakeIdSchema } from "@/features/room-intakes/schema";
import { AdminApiError } from "@/lib/api/errors";

export default async function RoomIntakeDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!roomIntakeIdSchema.safeParse(id).success) notFound();
  if (id !== id.toLowerCase()) redirect(roomIntakeDetailHref(id.toLowerCase()));

  let intake;
  try {
    intake = await readRoomIntake(id);
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 404) notFound();
    throw cause;
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow={
          <Link
            className="admin-focus text-brand underline-offset-4 hover:underline"
            href={ROOM_INTAKE_LIST_PATH}
          >
            간편 매물 접수 목록
          </Link>
        }
        title={intake.location.apartmentName}
      />
      <RoomIntakeDetailView intake={intake} />
    </div>
  );
}
