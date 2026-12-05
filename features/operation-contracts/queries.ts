import "server-only";
import { readAdminApi } from "@/lib/api/client";
import { offlineContractDetailSchema } from "@/lib/api/operation-schemas";
import { contractHref } from "./models";
export const readContract = (id: string, returnTo = contractHref(id)) =>
  readAdminApi({
    operationId: "OCT-01",
    pathParameters: { id },
    responseSchema: offlineContractDetailSchema.refine(
      (v) => v.id.toLowerCase() === id.toLowerCase(),
    ),
    returnTo,
  });
