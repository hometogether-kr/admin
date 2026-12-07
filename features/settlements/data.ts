import "server-only";

import { readAdminApi } from "@/lib/api/client";
import { PAGE_SIZE, SETTLEMENTS, roundsResponse, transactionDetailResponse, transactionsResponse } from "./models";

export function getSettlementTransactions(page: number) {
  return readAdminApi({
    operationId: "SET-01",
    query: { page, limit: PAGE_SIZE },
    responseSchema: transactionsResponse,
    returnTo: page === 1 ? SETTLEMENTS : `${SETTLEMENTS}?page=${page}`,
  });
}

export function getSettlementTransaction(transactionId: string, page: number, returnTo: string) {
  return readAdminApi({
    operationId: "SET-02",
    pathParameters: { transactionId },
    query: { page, limit: PAGE_SIZE },
    responseSchema: transactionDetailResponse.refine((result) => result.transaction.id === transactionId),
    returnTo,
  });
}

export function getSettlementRounds(contractId: string, page: number, returnTo: string) {
  return readAdminApi({
    operationId: "SET-03",
    query: { contractId, page, limit: PAGE_SIZE },
    responseSchema: roundsResponse.refine((result) => result.items.every((round) => round.contractId === contractId)),
    returnTo,
  });
}
