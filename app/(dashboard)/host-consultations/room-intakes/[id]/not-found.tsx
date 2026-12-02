import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { ROOM_INTAKE_LIST_PATH } from "@/features/room-intakes/constants";

export default function RoomIntakeNotFound() {
  return (
    <EmptyState
      action={
        <Link
          className="admin-focus font-semibold text-brand hover:underline"
          href={ROOM_INTAKE_LIST_PATH}
        >
          간편 매물 접수 목록으로 돌아가기
        </Link>
      }
      description="삭제되었거나 존재하지 않는 접수입니다."
      title="간편 매물 접수를 찾을 수 없습니다"
    />
  );
}
