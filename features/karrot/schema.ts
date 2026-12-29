import { z } from "zod";

export const listPath = "/host-consultations/karrot";
export const detailPath = (id: string) => listPath + "/" + id;
export const pagePath = (page: number) => listPath + "?page=" + page;

const summary = z.object({
  id: z.uuid(),
  name: z.string(),
  submittedAt: z.iso.datetime(),
  completed: z.boolean(),
});

export const karrotList = z.object({
  items: z.array(summary.extend({ region: z.string() }).strict()),
  totalPages: z.int().nonnegative(),
});

export const karrotDetail = summary.extend({
  phone: z.string().regex(/^\d*$/),
  version: z.int().positive(),
  memo: z.string(),
  answers: z.array(z.object({
    questionId: z.string(),
    question: z.string(),
    answer: z.union([z.string(), z.array(z.string()), z.null()]),
  })),
  deliveries: z.array(z.object({
    kind: z.enum(["received", "completed"]),
    state: z.enum(["queued", "sending", "pending", "delivered", "failed", "unknown", "excluded"]),
    reason: z.enum(["disabled", "invalid_contact", "duplicate", "completed"]).nullable(),
    updatedAt: z.iso.datetime(),
  })),
});
export const memoInput = z.object({
  id: z.uuid(),
  memo: z.string().trim().max(2000),
  version: z.int().positive(),
});
export type KarrotDetail = z.infer<typeof karrotDetail>;
