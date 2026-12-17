export const HOST_CONSULTATION_REGION_TYPES = [
  "university",
  "subway",
  "custom_university",
  "custom_subway",
  "custom",
] as const;

export const HOST_CONSULTATION_HOUSING_TYPES = [
  "owned",
  "leased_or_rented",
] as const;

export const HOST_CONSULTATION_STATUSES = [
  "pending",
  "contacted",
  "closed",
] as const;

export type HostConsultationRegionType =
  (typeof HOST_CONSULTATION_REGION_TYPES)[number];
export type HostConsultationHousingType =
  (typeof HOST_CONSULTATION_HOUSING_TYPES)[number];
export type HostConsultationStatus =
  (typeof HOST_CONSULTATION_STATUSES)[number];

export const RENT_DIAGNOSIS_BUILDING_TYPES = [
  "apartment",
  "detached_house",
  "villa",
] as const;
export const RENT_DIAGNOSIS_LIVING_ARRANGEMENTS = [
  "alone",
  "with_family",
] as const;
export const RENT_DIAGNOSIS_BATHROOM_COUNTS = ["one", "two_or_more"] as const;
export const RENT_DIAGNOSIS_EQUIPMENT_STATUSES = [
  "available",
  "unavailable",
  "planned",
] as const;
