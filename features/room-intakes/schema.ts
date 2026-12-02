import "server-only";

import { z } from "zod";

import { adminPaginatedSchema } from "@/lib/api/pagination-schema";
import {
  ROOM_INTAKE_MAX_PAGE_SIZE,
  ROOM_INTAKE_MAX_VERSION,
  ROOM_INTAKE_STATUSES,
} from "./constants";

export const roomIntakeIdSchema = z.uuid();
const statusSchema = z.enum(ROOM_INTAKE_STATUSES);
const versionSchema = z.number().int().min(1).max(ROOM_INTAKE_MAX_VERSION);
const phoneSchema = z.string().regex(/^\+8210[0-9]{8}$/u);
const locationNameSchema = z.string().min(1).max(160);
const contactNameSchema = z.string().min(1).max(100);
const roomCountSchema = z.number().int().min(1).max(100);
const facilityUsageSchema = z.enum(["available", "negotiable", "unavailable"]);
const guestOptionSchema = z.enum([
  "bed",
  "desk",
  "chair",
  "airConditioner",
  "wifi",
  "wardrobe",
  "doorLock",
  "none",
]);

const amount = (maximum: number) =>
  z.strictObject({
    kind: z.literal("amount"),
    amountKrw: z.number().int().min(1).max(maximum),
  });
const undecided = z.strictObject({ kind: z.literal("undecided") });
const monthlyRentSchema = z.discriminatedUnion("kind", [
  amount(100_000_000),
  undecided,
]);
const otherChargeSchema = z.discriminatedUnion("kind", [
  amount(1_000_000_000),
  z.strictObject({ kind: z.literal("none") }),
  undecided,
]);

export const roomIntakeStatusResponseSchema = z.strictObject({
  id: roomIntakeIdSchema,
  status: statusSchema,
  version: versionSchema,
  updatedAt: z.iso.datetime(),
});

const summarySchema = roomIntakeStatusResponseSchema
  .extend({
    contactName: contactNameSchema,
    contactPhone: phoneSchema,
    areaName: locationNameSchema,
    apartmentName: locationNameSchema,
    offeredRoomCount: roomCountSchema,
    monthlyRent: monthlyRentSchema,
    createdAt: z.iso.datetime(),
  })
  .readonly();

export const roomIntakeListSchema = adminPaginatedSchema(summarySchema).refine(
  ({ limit }) => limit <= ROOM_INTAKE_MAX_PAGE_SIZE,
  {
    error: "Room intake page limit exceeds the API contract.",
    path: ["limit"],
  },
);

export const roomIntakeDetailSchema = roomIntakeStatusResponseSchema
  .extend({
    createdAt: z.iso.datetime(),
    formVersion: z.literal("room_intake_v1"),
    registrantRelationship: z.enum(["owner", "familyProxy"]),
    location: z.strictObject({
      areaName: locationNameSchema,
      apartmentName: locationNameSchema,
    }),
    household: z.strictObject({
      totalRoomCount: roomCountSchema,
      residentCount: z.number().int().min(0).max(100),
    }),
    guestSpace: z.strictObject({
      offeredRoomCount: roomCountSchema,
      options: z.array(guestOptionSchema).min(1).max(8),
    }),
    facilities: z.strictObject({
      kitchenUsage: facilityUsageSchema,
      washingMachineUsage: facilityUsageSchema,
      bathroomUsage: z.enum(["private", "shared"]),
    }),
    pricing: z.strictObject({
      monthlyRent: monthlyRentSchema,
      deposit: otherChargeSchema,
      maintenanceFee: otherChargeSchema,
    }),
    contact: z.strictObject({ name: contactNameSchema, phone: phoneSchema }),
    privacyConsent: z.strictObject({
      agreed: z.literal(true),
      version: z.string().min(1).max(80),
      agreedAt: z.iso.datetime(),
    }),
    source: z.literal("room_register_web"),
  })
  .readonly();

export const roomIntakeStatusInputSchema = z.strictObject({
  id: roomIntakeIdSchema,
  status: statusSchema,
  expectedVersion: z
    .string()
    .regex(/^[1-9][0-9]*$/u)
    .transform(Number)
    .pipe(versionSchema),
});

export type RoomIntakeDetail = z.output<typeof roomIntakeDetailSchema>;
export type RoomIntakeList = z.output<typeof roomIntakeListSchema>;
