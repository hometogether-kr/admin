import { z } from "zod";
export type SearchParams = Readonly<
  Record<string, string | readonly string[] | undefined>
>;
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(100000));
const name = z.string().trim().min(1).max(100).optional().catch(undefined);
const phone = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().regex(/^\d{1,32}$/))
  .optional()
  .catch(undefined);
const common = {
  page: positive.catch(1),
  limit: positive.pipe(z.number().max(100)).catch(20),
  name,
};
const customers = z.object({
  ...common,
  type: z.enum(["guest", "host"]).optional().catch(undefined),
  phone,
});
const rooms = z.object({
  ...common,
  linkStatus: z
    .enum(["unlinked", "review", "confirmed"])
    .optional()
    .catch(undefined),
  hostId: z.uuid().optional().catch(undefined),
  scheduleHold: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional()
    .catch(undefined),
});
export type CustomerQuery = z.output<typeof customers>;
export type RoomQuery = z.output<typeof rooms>;
export const parseCustomerQuery = (params: SearchParams) =>
  customers.parse(params);
export const parseRoomQuery = (params: SearchParams) => rooms.parse(params);
export function queryHref(
  path: string,
  query: Readonly<Record<string, string | number | boolean | undefined>>,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") search.set(key, String(value));
  return search.size ? `${path}?${search.toString()}` : path;
}
export const CUSTOMER_PATH = "/operation/customers";
export const ROOM_PATH = "/operation/rooms";
export const customerHref = (id: string) =>
  `${CUSTOMER_PATH}/${id.toLowerCase()}`;
export const roomHref = (id: string) => `${ROOM_PATH}/${id.toLowerCase()}`;
export const customerListHref = (query: CustomerQuery) =>
  queryHref(CUSTOMER_PATH, query);
export const roomListHref = (query: RoomQuery) => queryHref(ROOM_PATH, query);
