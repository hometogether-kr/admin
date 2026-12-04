import { z } from "zod";
import {
  operatingCustomerSchema,
  operatingRoomSchema,
} from "@/lib/api/operation-schemas";

export const idSchema = z.uuid();
const date = z.iso.date();
const text = z.string().nullable();
const ref = z.object({ id: idSchema, name: z.string() });
export const roomLinkStatus = z.enum(["unlinked", "review", "confirmed"]);
export const scheduleEntrySchema = z.object({
  source: z.enum(["online", "offline"]),
  id: idSchema,
  state: z.string(),
  lifecycle: z.enum(["upcoming", "residing", "ended"]),
  startDate: date,
  plannedEndDate: date,
  actualEndDate: date.nullable(),
  holdEndDate: date,
  periodReviewHold: z.boolean(),
  guest: z.object({ id: idSchema, name: text }),
  monthlyRentKrw: z.number().int().nonnegative().nullable(),
});
export const residenceSchema = z.object({
  id: idSchema,
  contractId: idSchema.nullable(),
  operatingRoomId: idSchema.nullable(),
  roomName: text,
  residenceType: text,
  startDate: date.nullable(),
  plannedEndDate: date.nullable(),
  actualEndDate: date.nullable(),
  endType: text,
  endReason: text,
});
export const customerDetailSchema = operatingCustomerSchema.safeExtend({
  churnReason: text,
  rooms: z.array(ref.extend({ linkStatus: roomLinkStatus })),
  contracts: z.array(scheduleEntrySchema.extend({ operatingRoom: ref })),
  applications: z.array(
    z.object({
      id: idSchema,
      submittedAt: z.iso.datetime({ offset: true }),
      processingStatus: z.enum(["received", "contracted", "closed"]),
      closedReason: text,
      contractId: idSchema.nullable(),
    }),
  ),
  residenceRecords: z.array(residenceSchema),
});
export const customerCreatedSchema = z.object({
  customer: operatingCustomerSchema,
  duplicateCandidates: z.array(
    z.object({
      id: idSchema,
      name: z.string(),
      status: z.string(),
      crmCustomerId: text,
    }),
  ),
});
export const candidateSchema = z.object({
  siteRoomId: idSchema,
  title: z.string(),
  addressRoad: text,
  addressDetail: text,
  roomStatus: z.string(),
  linkedOperatingRoomId: idSchema.nullable(),
});
export const candidatesSchema = z.object({ items: z.array(candidateSchema) });
export const scheduleSchema = z.object({
  operatingRoom: operatingRoomSchema.nullable(),
  siteRoom: z
    .object({ id: idSchema, title: z.string(), roomStatus: z.string() })
    .nullable(),
  moveInAvailability: z.discriminatedUnion("state", [
    z.object({ state: z.literal("available"), date }),
    z.object({ state: z.literal("unknown"), date: z.null() }),
  ]),
  entries: z.array(scheduleEntrySchema),
});
export const pageSchema = <Schema extends z.ZodType>(item: Schema) =>
  z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    limit: z.number().int().min(1).max(100),
    totalPages: z.number().int().nonnegative(),
  });
export const customerListSchema = pageSchema(operatingCustomerSchema);
export const roomListSchema = pageSchema(operatingRoomSchema);
const blankNull = (value: unknown) =>
  typeof value === "string" && !value.trim() ? null : value;
const nullableInput = (max: number) =>
  z.preprocess(blankNull, z.string().trim().min(1).max(max).nullable());
export const customerInputSchema = z
  .object({
    type: z.enum(["guest", "host"]),
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(1).max(32).regex(/\d/),
    gender: z.preprocess(
      blankNull,
      z.enum(["female", "male", "couple"]).nullable(),
    ),
    address: nullableInput(500),
  })
  .refine(
    (v) => v.type !== "guest" || (v.address === null && v.gender !== "couple"),
    { message: "게스트는 주소와 커플 성별을 지정할 수 없습니다." },
  );
const amountInput = z
  .string()
  .trim()
  .regex(/^\d*$/)
  .transform((value) => (value === "" ? null : Number(value)))
  .pipe(z.number().int().min(0).max(1_000_000_000).nullable());
export const roomInputSchema = z.object({
  hostId: idSchema,
  name: z.string().trim().min(1).max(100),
  monthlyRentKrw: amountInput,
  managementFeeKrw: amountInput,
  exitFeeKrw: amountInput,
  depositKrw: amountInput,
  depositAuto: z.enum(["true", "false"]).transform((v) => v === "true"),
  hostAddress: nullableInput(500),
});
const versionInput = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(2_147_483_647));
export const linkInputSchema = z
  .object({
    id: idSchema,
    action: z.enum(["confirm", "review", "unlink"]),
    expectedVersion: versionInput,
    siteRoomId: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (v.action === "confirm" && !idSchema.safeParse(v.siteRoomId).success)
      ctx.addIssue({
        code: "custom",
        path: ["siteRoomId"],
        message: "연결할 매물 ID를 확인해 주세요.",
      });
  })
  .transform(({ siteRoomId, ...rest }) =>
    rest.action === "confirm"
      ? { ...rest, siteRoomId: siteRoomId.toLowerCase() }
      : rest,
  );
export const scheduleQuerySchema = z
  .object({
    from: date.optional(),
    to: date.optional(),
    includeEnded: z.boolean().default(true),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "시작일은 종료일보다 늦을 수 없습니다.",
  });
export type CustomerDetail = z.output<typeof customerDetailSchema>;
export type CustomerCreated = z.output<typeof customerCreatedSchema>;
export type Candidate = z.output<typeof candidateSchema>;
export type OperationSchedule = z.output<typeof scheduleSchema>;
export type ScheduleQuery = z.output<typeof scheduleQuerySchema>;
