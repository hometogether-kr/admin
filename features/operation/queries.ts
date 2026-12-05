import "server-only";
import { readAdminApi } from "@/lib/api/client";
import {
  candidatesSchema,
  customerDetailSchema,
  customerListSchema,
  roomListSchema,
  scheduleSchema,
  type ScheduleQuery,
} from "./schemas";
import {
  customerHref,
  customerListHref,
  roomHref,
  roomListHref,
  queryHref,
  type CustomerQuery,
  type RoomQuery,
} from "./query-state";
export const readCustomers = (
  query: CustomerQuery,
  returnTo = customerListHref(query),
) =>
  readAdminApi({
    operationId: "OPC-01",
    query,
    responseSchema: customerListSchema,
    returnTo,
  });
export const readCustomer = (id: string, returnTo = customerHref(id)) =>
  readAdminApi({
    operationId: "OPC-02",
    pathParameters: { id },
    responseSchema: customerDetailSchema.refine(
      (v) => v.id.toLowerCase() === id.toLowerCase(),
    ),
    returnTo,
  });
export const readRooms = (query: RoomQuery) =>
  readAdminApi({
    operationId: "OPR-01",
    query,
    responseSchema: roomListSchema,
    returnTo: roomListHref(query),
  });
export const readCandidates = (id: string) =>
  readAdminApi({
    operationId: "OPR-03",
    pathParameters: { id },
    responseSchema: candidatesSchema,
    returnTo: roomHref(id),
  });
export const readSchedule = (
  id: string,
  query: ScheduleQuery,
  returnTo = queryHref(roomHref(id), query),
) =>
  readAdminApi({
    operationId: "OPR-06",
    pathParameters: { id },
    query,
    responseSchema: scheduleSchema.refine(
      (v) => v.operatingRoom?.id.toLowerCase() === id.toLowerCase(),
    ),
    returnTo,
  });
