import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { DefinitionList } from "@/components/ui/definition-list";
import { AdminApiError } from "@/lib/api/errors";
import { requireAdminSession } from "@/lib/auth/session";
import { getRoomPublicationState, roomIdSchema } from "@/features/rooms/action-schema";
import { RoomMutationProvider } from "@/features/rooms/components/room-mutation-provider";
import { LegacyRoomDetail } from "@/features/rooms/components/legacy-room-detail";
import { RegistrationRoomDetail } from "@/features/rooms/components/registration-room-detail";
import { RoomCoreEditForm } from "@/features/rooms/components/room-core-edit-form";
import { RoomMetadataEditForm } from "@/features/rooms/components/room-metadata-edit-form";
import { RoomAddressEditForm } from "@/features/rooms/components/room-address-edit-form";
import { RoomActionPanel } from "@/features/rooms/components/room-action-panel";
import { RoomStatusBadge } from "@/features/rooms/components/room-status-badge";
import { ROOM_STATUS_LABELS } from "@/features/rooms/constants";
import { booleanLabel, formatDate } from "@/features/rooms/format";
import { RoomMutationReceipt } from "@/features/rooms/mutation-receipt";
import { readRoom } from "@/features/rooms/queries";

type RoomDetailPageProps = { readonly params: Promise<{ readonly id: string }> };

async function readRoomOrNotFound(roomId: string) {
  try {
    return await readRoom(roomId);
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 404) notFound();
    throw cause;
  }
}

export default async function RoomDetailPage({ params }: RoomDetailPageProps) {
  const parsedId = roomIdSchema.safeParse((await params).id);
  if (!parsedId.success) notFound();

  const room = await readRoomOrNotFound(parsedId.data);
  const session = await requireAdminSession();
  const isV2 = room.registrationContractVersion === 2;
  const roomId = isV2 ? room.roomId : room.id;
  const roomTitle = room.title ?? "제목 없는 방";
  const publication = getRoomPublicationState(room);

  return (
    <RoomMutationProvider key={roomId}><div className="grid gap-8">
      <PageHeader
        actions={
          <Link
            className="admin-focus admin-control inline-flex items-center justify-center rounded-control border border-line bg-surface px-4 text-body font-semibold text-ink"
            href="/rooms"
          >
            목록으로
          </Link>
        }
        description={isV2 ? room.subtitle ?? undefined : "등록 계약과 운영 상태를 확인·관리합니다."}
        eyebrow={<span className="admin-break-anywhere font-mono">{roomId}</span>}
        title={roomTitle}
      />
      <RoomMutationReceipt roomId={roomId} surface="detail" />
      <div className="flex flex-wrap gap-2">
        <RoomStatusBadge status={room.roomStatus} />
        <Badge variant={room.isPublic ? "success" : "neutral"}>{room.isPublic ? "공개" : "비공개"}</Badge>
        <Badge variant="info">{isV2 ? "등록 계약 v2" : "Legacy"}</Badge>
      </div>
      <Alert variant={publication.needsAddressVerification || publication.needsCoordinates ? "warning" : "info"}>
        {publication.notice}
      </Alert>
      <DefinitionList items={isV2 ? [
        { label: "방 ID", value: room.roomId },
        { label: "상태", value: ROOM_STATUS_LABELS[room.roomStatus] },
        { label: "공개 여부", value: booleanLabel(room.isPublic) },
        { label: "제출일", value: formatDate(room.submittedAt) },
        { label: "등록 계약 버전", value: 2 },
      ] : [
        { label: "방 ID", value: room.id },
        { label: "호스트 ID", value: room.hostId },
        { label: "상태", value: ROOM_STATUS_LABELS[room.roomStatus] },
        { label: "공개 여부", value: booleanLabel(room.isPublic) },
        { label: "등록 계약 버전", value: "Legacy" },
      ]} />
      {isV2 ? <RegistrationRoomDetail room={room} /> : <LegacyRoomDetail room={room} />}
      {isV2 ? <>
        <RoomMetadataEditForm floor={room.data.location.floor} roomId={roomId} subtitle={room.subtitle} />
        <RoomAddressEditForm location={room.data.location} roomId={roomId} />
      </> : null}
      <RoomCoreEditForm
        depositKrw={isV2 ? room.data.pricing.depositKrw : room.depositKrw}
        description={isV2 ? room.data.descriptions.roomDescription : room.description}
        maintenanceFeeKrw={isV2 ? room.data.pricing.maintenanceFeeKrw : room.maintenanceFeeKrw}
        monthlyRentKrw={isV2 ? room.data.pricing.monthlyRentKrw : room.monthlyRentKrw}
        roomId={roomId}
      />
      <RoomActionPanel
        canHide={session.adminRole === "super" && publication.canHide}
        currentAddressHidden={room.isAddressDetailHidden}
        currentMemo={room.internalMemo}
        canApprove={publication.canPublish}
        publishLabel={publication.publishLabel}
        roomId={roomId}
      />
    </div></RoomMutationProvider>
  );
}
