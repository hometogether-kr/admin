import "server-only";

import { z } from "zod";

import { adminPaginatedSchema } from "@/lib/api/pagination-schema";
import {
  HOST_CONSULTATION_HOUSING_TYPES,
  LEGACY_REGION_TYPES,
  HOST_CONSULTATION_STATUSES,
} from "@/features/host-consultations/constants";

export const hostConsultationIdSchema = z.uuid();

const commonFields = {
  id: hostConsultationIdSchema,
  userId: z.uuid().nullable(),
  regionName: z.string().min(1).max(160),
  phone: z.string().min(1).max(40),
  normalizedPhone: z.string().min(1).max(20),
  privacyConsentAgreed: z.literal(true),
  privacyConsentAgreedAt: z.iso.datetime(),
  privacyConsentVersion: z.string().min(1).max(80),
  source: z.string().min(1).max(80),
  status: z.enum(HOST_CONSULTATION_STATUSES),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

const equipmentStatus = z.enum(["available", "unavailable", "planned"]);

// Before the API migration older responses omit the version and all six new fields.
export const hostConsultationSchema = z
  .discriminatedUnion("formVersion", [
    z.strictObject({
      ...commonFields,
      formVersion: z.literal("v1").optional(),
      regionType: z.enum(LEGACY_REGION_TYPES),
      regionId: z.uuid().nullable(),
      customUniversityName: z.string().min(1).max(160).nullable(),
      customSubwayName: z.string().min(1).max(160).nullable(),
      roomCount: z.number().int().min(1).max(3),
      hasAirConditioner: z.boolean(),
      housingType: z.enum(HOST_CONSULTATION_HOUSING_TYPES),
      buildingType: z.null().optional(),
      livingArrangement: z.null().optional(),
      bathroomCount: z.null().optional(),
      deskStatus: z.null().optional(),
      airConditionerStatus: z.null().optional(),
      bedStatus: z.null().optional(),
    }),
    z.strictObject({
      ...commonFields,
      formVersion: z.literal("v2"),
      regionType: z.literal("custom"),
      regionId: z.null(),
      customUniversityName: z.null(),
      customSubwayName: z.null(),
      roomCount: z.null(),
      hasAirConditioner: z.null(),
      housingType: z.null(),
      buildingType: z.enum(["apartment", "detached_house", "villa"]),
      livingArrangement: z.enum(["alone", "with_family"]),
      bathroomCount: z.enum(["one", "two_or_more"]),
      deskStatus: equipmentStatus,
      airConditionerStatus: equipmentStatus,
      bedStatus: equipmentStatus,
    }),
  ])
  .readonly();

export const hostConsultationListSchema = adminPaginatedSchema(
  hostConsultationSchema,
).superRefine((response, context) => {
  if (response.limit > 100) {
    context.addIssue({
      code: "custom",
      message: "Host consultation page limit exceeds the API contract",
      path: ["limit"],
    });
  }
});

export type HostConsultation = z.output<typeof hostConsultationSchema>;
export type HostConsultationList = z.output<typeof hostConsultationListSchema>;
