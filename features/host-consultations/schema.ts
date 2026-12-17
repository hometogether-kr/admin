import "server-only";

import { z } from "zod";

import { adminPaginatedSchema } from "@/lib/api/pagination-schema";
import {
  HOST_CONSULTATION_HOUSING_TYPES,
  HOST_CONSULTATION_REGION_TYPES,
  HOST_CONSULTATION_STATUSES,
  RENT_DIAGNOSIS_BUILDING_TYPES,
  RENT_DIAGNOSIS_LIVING_ARRANGEMENTS,
  RENT_DIAGNOSIS_BATHROOM_COUNTS,
  RENT_DIAGNOSIS_EQUIPMENT_STATUSES,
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

const v1Schema = z.strictObject({
  ...commonFields,
  // The API before #115 has neither formVersion nor the six diagnosis fields.
  formVersion: z.literal("v1").default("v1"),
  regionType: z.enum(
    HOST_CONSULTATION_REGION_TYPES.filter((type) => type !== "custom"),
  ),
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
});

const v2Schema = z.strictObject({
  ...commonFields,
  formVersion: z.literal("v2"),
  regionType: z.literal("custom"),
  regionId: z.null(),
  customUniversityName: z.null(),
  customSubwayName: z.null(),
  roomCount: z.null(),
  hasAirConditioner: z.null(),
  housingType: z.null(),
  buildingType: z.enum(RENT_DIAGNOSIS_BUILDING_TYPES),
  livingArrangement: z.enum(RENT_DIAGNOSIS_LIVING_ARRANGEMENTS),
  bathroomCount: z.enum(RENT_DIAGNOSIS_BATHROOM_COUNTS),
  deskStatus: z.enum(RENT_DIAGNOSIS_EQUIPMENT_STATUSES),
  airConditionerStatus: z.enum(RENT_DIAGNOSIS_EQUIPMENT_STATUSES),
  bedStatus: z.enum(RENT_DIAGNOSIS_EQUIPMENT_STATUSES),
});

export const hostConsultationSchema = z.union([v1Schema, v2Schema]).readonly();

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
