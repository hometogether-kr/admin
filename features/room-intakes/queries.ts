import "server-only";

import { readAdminApi } from "@/lib/api/client";
import { roomIntakeDetailHref } from "./constants";
import { roomIntakeListHref, type RoomIntakeListQuery } from "./query-state";
import { roomIntakeDetailSchema, roomIntakeListSchema } from "./schema";

export function readRoomIntakes(query: RoomIntakeListQuery) {
  return readAdminApi({
    operationId: "RIN-01",
    query,
    responseSchema: roomIntakeListSchema,
    returnTo: roomIntakeListHref(query, query.page),
  });
}

export function readRoomIntake(id: string) {
  return readAdminApi({
    operationId: "RIN-02",
    pathParameters: { id },
    responseSchema: roomIntakeDetailSchema,
    returnTo: roomIntakeDetailHref(id),
  });
}
