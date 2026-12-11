import "server-only";
import { readAdminApi } from "@/lib/api/client";
import { listHref, type ListQuery } from "./models";
import {
  hostContractListSchema,
  hostContractDetailSchema,
  templatesSchema,
  deliveryStatusSchema,
} from "./schemas";
export const listHostContracts = (query: ListQuery) =>
  readAdminApi({
    operationId: "HCT-01",
    query,
    responseSchema: hostContractListSchema,
    returnTo: listHref(query),
  });
export const getHostContract = (id: string) =>
  readAdminApi({
    operationId: "HCT-02",
    pathParameters: { id },
    responseSchema: hostContractDetailSchema,
    returnTo: `/host-contracts/${id}`,
  });
export const listContractTemplates = (id: string) =>
  readAdminApi({
    operationId: "HCT-03",
    responseSchema: templatesSchema,
    returnTo: `/host-contracts/${id}`,
  });

export const getContractDeliveryStatus = (id: string) =>
  readAdminApi({
    operationId: "HCT-09",
    pathParameters: { id },
    responseSchema: deliveryStatusSchema,
    returnTo: `/host-contracts/${id}`,
  });
