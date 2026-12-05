import "server-only";
import { readAdminApi } from "@/lib/api/client";
import { studentApplicationDetailSchema } from "@/lib/api/operation-schemas";
import {
  applicationHref,
  applicationListHref,
  applicationListSchema,
  type ApplicationQuery,
} from "./models";
export const applicationResponseSchema = (id: string) =>
  studentApplicationDetailSchema.refine(
    (v) => v.id.toLowerCase() === id.toLowerCase(),
  );
export const readApplications = (query: ApplicationQuery) =>
  readAdminApi({
    operationId: "OPA-01",
    query,
    responseSchema: applicationListSchema,
    returnTo: applicationListHref(query),
  });
export const readApplication = (id: string, returnTo = applicationHref(id)) =>
  readAdminApi({
    operationId: "OPA-02",
    pathParameters: { id },
    responseSchema: applicationResponseSchema(id),
    returnTo,
  });
