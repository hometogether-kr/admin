import { z } from "zod";

import {
  ROOM_INTAKE_LIST_PATH,
  ROOM_INTAKE_MAX_PAGE_SIZE,
  ROOM_INTAKE_STATUSES,
} from "./constants";

export type RoomIntakeSearchParams = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

const positiveInteger = z
  .string()
  .regex(/^[1-9][0-9]*$/u)
  .transform(Number)
  .pipe(z.number().int().positive());

const listQuerySchema = z.object({
  page: positiveInteger.catch(1),
  limit: positiveInteger
    .pipe(z.number().max(ROOM_INTAKE_MAX_PAGE_SIZE))
    .catch(20),
  status: z.enum(ROOM_INTAKE_STATUSES).optional().catch(undefined),
});

export type RoomIntakeListQuery = z.output<typeof listQuerySchema>;

export function parseRoomIntakeListQuery(
  searchParams: RoomIntakeSearchParams,
): RoomIntakeListQuery {
  return listQuerySchema.parse(searchParams);
}

export function roomIntakeListHref(
  query: RoomIntakeListQuery,
  page: number,
): string {
  const search = new URLSearchParams({
    page: String(page),
    limit: String(query.limit),
  });
  if (query.status !== undefined) search.set("status", query.status);
  return `${ROOM_INTAKE_LIST_PATH}?${search.toString()}`;
}
