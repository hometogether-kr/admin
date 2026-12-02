import { redirect } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import { HostConsultationSectionNavigation } from "@/features/host-consultations/section-navigation";
import { RoomIntakeListView } from "@/features/room-intakes/list";
import { readRoomIntakes } from "@/features/room-intakes/queries";
import {
  parseRoomIntakeListQuery,
  roomIntakeListHref,
  type RoomIntakeSearchParams,
} from "@/features/room-intakes/query-state";

export default async function RoomIntakesPage({
  searchParams,
}: {
  readonly searchParams: Promise<RoomIntakeSearchParams>;
}) {
  const query = parseRoomIntakeListQuery(await searchParams);
  const data = await readRoomIntakes(query);
  const lastPage = Math.max(1, data.totalPages);
  if (query.page > lastPage) redirect(roomIntakeListHref(query, lastPage));

  return (
    <div className="grid gap-6">
      <PageHeader title="간편 매물 접수" />
      <HostConsultationSectionNavigation activeSection="room-intakes" />
      <RoomIntakeListView data={data} query={query} />
    </div>
  );
}
