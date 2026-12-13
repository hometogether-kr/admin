import { z } from "zod";

const uuid = z.uuid();
const text = z.string().nullable();
const date = z.iso.date();
const timestamp = z.iso.datetime({ offset: true });
const version = z.number().int().min(1).max(2_147_483_647);
const amount = z.number().int().nonnegative().nullable();
const reference = z.object({ id: uuid, name: z.string() });
const lifecycle = z.enum(["upcoming", "residing", "ended"]);
const state = z.enum(["confirmed", "cancelled", "ended", "early_terminated"]);
export const houseStructureSchema = z.enum([
  "villa",
  "detachedHouse",
  "apartment",
]);
// answers/labels are intentionally public dynamic form JSON, unlike crm_raw.
const answers = z.record(z.string(), z.json());

// z.object strips undeclared fields at every fixed-shape boundary.
export const operatingCustomerSchema = z
  .object({
    id: uuid,
    type: z.enum(["guest", "host"]),
    name: z.string(),
    phone: z.string(),
    gender: z.enum(["female", "male", "couple"]).nullable(),
    status: z.enum([
      "inquiry",
      "visit_reserved",
      "room_registered",
      "residing",
      "contract_ended",
      "early_departure",
      "direct_trade",
      "churned",
    ]),
    address: text,
    churnDate: date.nullable(),
    crmCustomerId: text,
    version,
    updatedAt: timestamp,
  })
  .refine((value) => value.type !== "guest" || value.address === null, {
    message: "Guest address must not be exposed",
    path: ["address"],
  });

export const operatingRoomSchema = z.object({
  id: uuid,
  name: z.string(),
  crmRoomId: text,
  host: reference.extend({ address: text }),
  monthlyRentKrw: amount,
  managementFeeKrw: amount,
  exitFeeKrw: amount,
  depositKrw: amount,
  depositAuto: z.boolean(),
  underMaintenance: z.boolean(),
  link: z.object({
    status: z.enum(["unlinked", "review", "confirmed"]),
    siteRoomId: uuid.nullable(),
    siteRoomTitle: text,
    confirmedAt: timestamp.nullable(),
    confirmedBy: uuid.nullable(),
  }),
  scheduleHold: z.object({ active: z.boolean(), reason: text }),
  version,
});

export const studentApplicationDetailSchema = z.object({
  id: uuid,
  source: z.string(),
  submissionId: z.string(),
  crmApplicationId: text,
  submittedAt: timestamp,
  applicantName: z.string(),
  phone: z.string(),
  email: text,
  answers,
  labels: answers,
  guardianPhone: text,
  guardianRelation: text,
  school: text,
  acquisitionSource: text,
  photoUrl: text,
  photoFolderUrl: text,
  consentVersion: text,
  linkStatus: z.enum(["pending", "review", "linked"]),
  customer: operatingCustomerSchema.nullable(),
  candidates: z.array(operatingCustomerSchema),
  processingStatus: z.enum(["received", "contracted", "closed"]),
  closedReason: text,
  decidedAt: timestamp.nullable(),
  decidedBy: uuid.nullable(),
  contract: z
    .object({
      id: uuid,
      state,
      lifecycle,
      operatingRoom: reference.nullable(),
      startDate: date,
      plannedEndDate: date,
    })
    .nullable(),
  version,
});

export const offlineContractDetailSchema = z.object({
  id: uuid,
  crmContractId: text,
  state,
  lifecycle,
  operatingRoom: reference.nullable(),
  guest: reference.nullable(),
  host: reference.nullable(),
  startDate: date,
  plannedEndDate: date,
  actualEndDate: date.nullable(),
  holdEndDate: date,
  exitConfirmedAt: timestamp.nullable(),
  statusReason: text,
  monthlyRentKrw: amount,
  managementFeeKrw: amount,
  exitFeeKrw: amount,
  depositKrw: amount,
  // 계약 조건 API 배포 전 응답에는 없으므로 미입력으로 읽는다.
  signedOn: date.nullable().default(null),
  houseStructure: houseStructureSchema.nullable().default(null),
  durationMonths: z.number().int().positive().nullable().default(null),
  periodReviewHold: z.boolean(),
  previousContractId: uuid.nullable(),
  application: z
    .object({ id: uuid, submittedAt: timestamp, answers, labels: answers })
    .nullable(),
  residenceRecords: z.array(
    z.object({
      id: uuid,
      contractId: uuid.nullable(),
      operatingRoomId: uuid.nullable(),
      roomName: text,
      residenceType: text,
      startDate: date.nullable(),
      plannedEndDate: date.nullable(),
      actualEndDate: date.nullable(),
      endType: text,
      endReason: text,
    }),
  ),
  history: z.array(
    z.object({
      action: z.string(),
      actorType: z.enum(["admin", "integration", "import", "system"]),
      actorUserId: uuid.nullable(),
      createdAt: timestamp,
    }),
  ),
  version,
});

export type HouseStructure = z.output<typeof houseStructureSchema>;
export type OperatingCustomer = z.output<typeof operatingCustomerSchema>;
export type OperatingRoom = z.output<typeof operatingRoomSchema>;
export type StudentApplicationDetail = z.output<
  typeof studentApplicationDetailSchema
>;
export type OfflineContractDetail = z.output<
  typeof offlineContractDetailSchema
>;
export type OperationConflict =
  | {
      readonly target: "application";
      readonly current: StudentApplicationDetail;
    }
  | { readonly target: "room"; readonly current: OperatingRoom }
  | { readonly target: "contract"; readonly current: OfflineContractDetail };

export function parseOperationConflict(
  operationId: string,
  value: unknown,
  expectedId: string | undefined,
): OperationConflict | undefined {
  // Exact mutation allowlist: read/create/unrelated domain errors cannot expose current.
  if (!expectedId || !uuid.safeParse(expectedId).success) return undefined;
  const target = ["OPA-03", "OPA-04", "OPA-05", "OPA-06"].includes(operationId)
    ? "application"
    : operationId === "OPR-05"
      ? "room"
      : ["OCT-03", "OCT-04", "OCT-05", "OCT-06", "OCT-07"].includes(operationId)
        ? "contract"
        : undefined;
  if (target === "application") {
    const parsed = studentApplicationDetailSchema.safeParse(value);
    if (
      parsed.success &&
      parsed.data.id.toLowerCase() === expectedId.toLowerCase()
    )
      return { target, current: parsed.data };
  } else if (target === "room") {
    const parsed = operatingRoomSchema.safeParse(value);
    if (
      parsed.success &&
      parsed.data.id.toLowerCase() === expectedId.toLowerCase()
    )
      return { target, current: parsed.data };
  } else if (target === "contract") {
    const parsed = offlineContractDetailSchema.safeParse(value);
    if (
      parsed.success &&
      parsed.data.id.toLowerCase() === expectedId.toLowerCase()
    )
      return { target, current: parsed.data };
  }
  return undefined;
}
