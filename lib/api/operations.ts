import "server-only";

import {
  ADMIN_ROLES,
  type AdminRole,
} from "@/lib/contracts/admin-role";

export { ADMIN_ROLES, type AdminRole };
export type AdminOperationDomain =
  | "operationCustomers"
  | "operationRooms"
  | "operationApplications"
  | "operationContracts"
  | "users"
  | "rooms"
  | "reservations"
  | "contracts"
  | "payments"
  | "settlements"
  | "reports"
  | "supports"
  | "hostContracts"
  | "hostConsultations"
  | "guestRegionRequests"
  | "notificationLogs";

export type AdminOperationContract = {
  readonly id: string;
  readonly domain: AdminOperationDomain;
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: `/admin/${string}`;
  readonly roles: readonly AdminRole[];
  readonly successStatus: 200 | 201 | 202 | 204;
  readonly response: string;
  readonly query: readonly string[];
  readonly body: readonly string[];
  readonly requestSource:
    | "not-applicable"
    | "production-swagger"
    | "local-controller-supplement";
  readonly rolesSource: "local-controller";
};

export const ADMIN_OPERATIONS = [
  { id: "HCT-09", domain: "hostContracts", method: "GET", path: "/admin/host-contracts/{id}/notification-status", roles: ["super"], successStatus: 200, response: "DeliveryStatus", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "HCT-10", domain: "hostContracts", method: "POST", path: "/admin/host-contracts/{id}/notification-invitations", roles: ["super"], successStatus: 202, response: "Invitation", query: [], body: ["expectedVersion"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },

  {"id": "HCT-01", "domain": "hostContracts", "method": "GET", "path": "/admin/host-contracts", "roles": ["super"], "successStatus": 200, "response": "HostContractList", "query": ["page", "limit", "status"], "body": [], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-02", "domain": "hostContracts", "method": "GET", "path": "/admin/host-contracts/{id}", "roles": ["super"], "successStatus": 200, "response": "HostContractDetail", "query": [], "body": [], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-03", "domain": "hostContracts", "method": "GET", "path": "/admin/host-contracts/templates", "roles": ["super"], "successStatus": 200, "response": "ContractTemplates", "query": [], "body": [], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-04", "domain": "hostContracts", "method": "POST", "path": "/admin/host-contracts", "roles": ["super"], "successStatus": 201, "response": "HostContractCommand", "query": [], "body": ["registeredPhone", "monthlyRentKrw", "depositKrw", "specialTerms?"], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-05", "domain": "hostContracts", "method": "PATCH", "path": "/admin/host-contracts/{id}", "roles": ["super"], "successStatus": 200, "response": "HostContractCommand", "query": [], "body": ["expectedVersion", "monthlyRentKrw", "depositKrw", "specialTerms", "templateVersionId"], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-06", "domain": "hostContracts", "method": "POST", "path": "/admin/host-contracts/{id}/close", "roles": ["super"], "successStatus": 200, "response": "HostContractCommand", "query": [], "body": ["expectedVersion"], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-07", "domain": "hostContracts", "method": "GET", "path": "/admin/host-contracts/{id}/pdf", "roles": ["super"], "successStatus": 200, "response": "PDF", "query": [], "body": [], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  {"id": "HCT-08", "domain": "hostContracts", "method": "POST", "path": "/admin/host-contracts/{id}/pdf-retry", "roles": ["super"], "successStatus": 200, "response": "PdfRetry", "query": [], "body": ["expectedVersion"], "requestSource": "local-controller-supplement", "rolesSource": "local-controller"},
  { id: "OPC-01", domain: "operationCustomers", method: "GET", path: "/admin/operation/customers", roles: ["super"], successStatus: 200, response: "Paginated<OperatingCustomer>", query: ["page", "limit", "type", "name", "phone"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPC-02", domain: "operationCustomers", method: "GET", path: "/admin/operation/customers/{id}", roles: ["super"], successStatus: 200, response: "OperatingCustomerDetail", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPC-03", domain: "operationCustomers", method: "POST", path: "/admin/operation/customers", roles: ["super"], successStatus: 201, response: "{customer,duplicateCandidates}", query: [], body: ["type", "name", "phone", "gender?", "address?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-01", domain: "operationRooms", method: "GET", path: "/admin/operation/rooms", roles: ["super"], successStatus: 200, response: "Paginated<OperatingRoom>", query: ["page", "limit", "linkStatus", "hostId", "name", "scheduleHold"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-02", domain: "operationRooms", method: "GET", path: "/admin/operation/rooms/{id}", roles: ["super"], successStatus: 200, response: "OperatingRoom", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-03", domain: "operationRooms", method: "GET", path: "/admin/operation/rooms/{id}/link-candidates", roles: ["super"], successStatus: 200, response: "{items}", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-04", domain: "operationRooms", method: "POST", path: "/admin/operation/rooms", roles: ["super"], successStatus: 201, response: "OperatingRoom", query: [], body: ["hostId", "name", "monthlyRentKrw?", "managementFeeKrw?", "exitFeeKrw?", "depositKrw?", "depositAuto?", "hostAddress?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-05", domain: "operationRooms", method: "PATCH", path: "/admin/operation/rooms/{id}/link", roles: ["super"], successStatus: 200, response: "OperatingRoom", query: [], body: ["action", "siteRoomId?", "expectedVersion"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-06", domain: "operationRooms", method: "GET", path: "/admin/operation/rooms/{id}/schedule", roles: ["super"], successStatus: 200, response: "OperationSchedule", query: ["from", "to", "includeEnded"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPR-07", domain: "operationRooms", method: "GET", path: "/admin/operation/site-rooms/{roomId}/schedule", roles: ["super"], successStatus: 200, response: "OperationSchedule", query: ["from", "to", "includeEnded"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-01", domain: "operationApplications", method: "GET", path: "/admin/operation/applications", roles: ["super"], successStatus: 200, response: "Paginated<StudentApplication>", query: ["page", "limit", "processingStatus", "linkStatus", "name", "phone"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-02", domain: "operationApplications", method: "GET", path: "/admin/operation/applications/{id}", roles: ["super"], successStatus: 200, response: "StudentApplicationDetail", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-03", domain: "operationApplications", method: "PATCH", path: "/admin/operation/applications/{id}", roles: ["super"], successStatus: 200, response: "StudentApplicationDetail", query: [], body: ["expectedVersion", "guardianPhone?", "guardianRelation?", "school?", "acquisitionSource?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-04", domain: "operationApplications", method: "PATCH", path: "/admin/operation/applications/{id}/link", roles: ["super"], successStatus: 200, response: "StudentApplicationDetail", query: [], body: ["expectedVersion", "customerId"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-05", domain: "operationApplications", method: "POST", path: "/admin/operation/applications/{id}/close", roles: ["super"], successStatus: 200, response: "StudentApplicationDetail", query: [], body: ["expectedVersion", "reason"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OPA-06", domain: "operationApplications", method: "POST", path: "/admin/operation/applications/{id}/confirm", roles: ["super"], successStatus: 200, response: "StudentApplicationDetail", query: [], body: ["expectedVersion", "operatingRoomId", "startDate", "durationMonths", "plannedEndDate?", "monthlyRentKrw", "signedOn", "houseStructure", "previousContractId?", "managementFeeKrw?", "exitFeeKrw?", "depositKrw?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-01", domain: "operationContracts", method: "GET", path: "/admin/operation/contracts/{id}", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-02", domain: "operationContracts", method: "POST", path: "/admin/operation/contracts", roles: ["super"], successStatus: 201, response: "OfflineContractDetail", query: [], body: ["operatingRoomId", "guestId", "startDate", "plannedEndDate?", "durationMonths?", "previousContractId?", "monthlyRentKrw?", "managementFeeKrw?", "exitFeeKrw?", "depositKrw?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-03", domain: "operationContracts", method: "PATCH", path: "/admin/operation/contracts/{id}", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: ["expectedVersion", "startDate?", "plannedEndDate?", "monthlyRentKrw?", "managementFeeKrw?", "exitFeeKrw?", "depositKrw?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-04", domain: "operationContracts", method: "POST", path: "/admin/operation/contracts/{id}/cancel", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: ["expectedVersion", "reason?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-05", domain: "operationContracts", method: "POST", path: "/admin/operation/contracts/{id}/end", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: ["expectedVersion", "reason?", "actualEndDate?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-06", domain: "operationContracts", method: "POST", path: "/admin/operation/contracts/{id}/early-exit", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: ["expectedVersion", "reason", "actualEndDate"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "OCT-07", domain: "operationContracts", method: "POST", path: "/admin/operation/contracts/{id}/release-review-hold", roles: ["super"], successStatus: 200, response: "OfflineContractDetail", query: [], body: ["expectedVersion", "reason?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "GRR-01", domain: "guestRegionRequests", method: "GET", path: "/admin/guest-region-requests", roles: ["cs", "super"], successStatus: 200, response: "{items,total,page,limit,totalPages}", query: ["page", "limit"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-01", domain: "users", method: "GET", path: "/admin/users", roles: ["super"], successStatus: 200, response: "AdminUserSummary[]", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-02", domain: "users", method: "GET", path: "/admin/users/{id}", roles: ["super"], successStatus: 200, response: "AdminUserDetail", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-03", domain: "users", method: "POST", path: "/admin/users/{id}/disablements", roles: ["super"], successStatus: 201, response: "{success:boolean}", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-04", domain: "users", method: "GET", path: "/admin/users/{id}/sanctions", roles: ["super"], successStatus: 200, response: "Sanction[]", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-05", domain: "users", method: "POST", path: "/admin/users/{id}/sanctions", roles: ["super"], successStatus: 201, response: "Sanction", query: [], body: ["sanctionType", "reason", "expiresAt?", "reportId?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "USR-06", domain: "users", method: "POST", path: "/admin/students/{id}/verification-approvals", roles: ["super"], successStatus: 201, response: "StudentProfile", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-07", domain: "users", method: "POST", path: "/admin/students/{id}/verification-rejections", roles: ["super"], successStatus: 201, response: "StudentProfile", query: [], body: ["reason"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-08", domain: "users", method: "PATCH", path: "/admin/users/{id}", roles: ["super"], successStatus: 200, response: "AdminUserDetail", query: [], body: ["name", "email", "phone", "introduction?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "USR-09", domain: "users", method: "DELETE", path: "/admin/users/{id}", roles: ["super"], successStatus: 204, response: "void", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "USR-10", domain: "users", method: "GET", path: "/admin/v2/users", roles: ["super"], successStatus: 200, response: "KakaoSyncMemberPage", query: ["keyword", "page", "limit"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-11", domain: "users", method: "GET", path: "/admin/v2/users/{id}", roles: ["super"], successStatus: 200, response: "KakaoSyncMemberDetail", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-12", domain: "users", method: "PATCH", path: "/admin/v2/users/{id}", roles: ["super"], successStatus: 204, response: "void", query: [], body: ["reason", "verificationId", "name?", "email?", "phone?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-13", domain: "users", method: "POST", path: "/admin/v2/users/{id}/privacy-actions", roles: ["super"], successStatus: 204, response: "void", query: [], body: ["action", "reason", "requestId"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-14", domain: "users", method: "GET", path: "/admin/operating-customer-link-requests", roles: ["super"], successStatus: 200, response: "MemberLinkRequestList", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-15", domain: "users", method: "GET", path: "/admin/operating-customer-link-requests/{id}/candidates", roles: ["super"], successStatus: 200, response: "MemberLinkCandidates", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-16", domain: "users", method: "POST", path: "/admin/operating-customer-link-requests/{id}/approvals", roles: ["super"], successStatus: 204, response: "void", query: [], body: ["customerId", "verificationId", "consentRecordId", "verificationMethod"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "USR-17", domain: "users", method: "DELETE", path: "/admin/operating-customer-links/{id}", roles: ["super"], successStatus: 204, response: "void", query: [], body: ["reason"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-01", domain: "rooms", method: "GET", path: "/admin/rooms", roles: ["room", "super"], successStatus: 200, response: "{items,total,page,limit,totalPages}", query: ["page", "limit", "status", "hostId"], body: [], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "ROM-02", domain: "rooms", method: "GET", path: "/admin/rooms/{id}", roles: ["room", "super"], successStatus: 200, response: "registrationContractVersion:2|null union", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "ROM-03", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/approvals", roles: ["room", "super"], successStatus: 201, response: "Room", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "ROM-04", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/rejections", roles: ["room", "super"], successStatus: 201, response: "Room", query: [], body: ["reason"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-05", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/revision-requests", roles: ["room", "super"], successStatus: 201, response: "Room", query: [], body: ["message"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-06", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/hidings", roles: ["super"], successStatus: 201, response: "Room", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "ROM-07", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/notification-resends", roles: ["room", "super"], successStatus: 204, response: "void", query: [], body: ["templateCode"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "ROM-08", domain: "rooms", method: "PATCH", path: "/admin/rooms/{id}/address-detail-visibility", roles: ["room", "super"], successStatus: 200, response: "Room", query: [], body: ["hidden"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-09", domain: "rooms", method: "PATCH", path: "/admin/rooms/{id}/internal-memo", roles: ["room", "super"], successStatus: 200, response: "Room", query: [], body: ["memo"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-10", domain: "rooms", method: "DELETE", path: "/admin/rooms/{id}/media/{mediaId}", roles: ["room", "super"], successStatus: 204, response: "void", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "ROM-11", domain: "rooms", method: "DELETE", path: "/admin/rooms/{id}", roles: ["room", "super"], successStatus: 204, response: "void", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "ROM-12", domain: "rooms", method: "PATCH", path: "/admin/rooms/{id}", roles: ["room", "super"], successStatus: 200, response: "Room", query: [], body: ["monthlyRentKrw", "depositKrw", "maintenanceFeeKrw", "description?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "ROM-13", domain: "rooms", method: "PATCH", path: "/admin/rooms/{id}/metadata", roles: ["room", "super"], successStatus: 200, response: "AdminPropertyMutationResponse", query: [], body: ["subtitle?", "floor?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-14", domain: "rooms", method: "PATCH", path: "/admin/rooms/{id}/address", roles: ["room", "super"], successStatus: 200, response: "AdminPropertyMutationResponse", query: [], body: ["buildingType?", "buildingTypeOther?", "addressRoad?", "addressJibun?", "addressDetail?", "legalDongCode?", "legalDongName?", "sido?", "sigungu?", "buildingDong?", "unitNumber?", "latitude?", "longitude?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "ROM-15", domain: "rooms", method: "POST", path: "/admin/rooms/{id}/address/verify", roles: ["room", "super"], successStatus: 200, response: "AdminPropertyMutationResponse", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "RES-01", domain: "reservations", method: "GET", path: "/admin/reservations", roles: ["reservation", "super"], successStatus: 200, response: "Reservation[]", query: ["status"], body: [], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "RES-02", domain: "reservations", method: "GET", path: "/admin/reservations/{id}", roles: ["reservation", "super"], successStatus: 200, response: "Reservation", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "RES-03", domain: "reservations", method: "PUT", path: "/admin/reservations/{id}/status", roles: ["reservation", "super"], successStatus: 200, response: "Reservation", query: [], body: ["status", "note?"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "RES-04", domain: "reservations", method: "POST", path: "/admin/reservations/{id}/notification-resends", roles: ["reservation", "super"], successStatus: 204, response: "void", query: [], body: ["templateCode"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "CON-01", domain: "contracts", method: "GET", path: "/admin/contracts", roles: ["super"], successStatus: 200, response: "Contract[]", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "CON-02", domain: "contracts", method: "GET", path: "/admin/contracts/{id}", roles: ["super"], successStatus: 200, response: "Contract", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "PAY-01", domain: "payments", method: "GET", path: "/admin/payments", roles: ["payment", "super"], successStatus: 200, response: "Payment[]", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "PAY-02", domain: "payments", method: "GET", path: "/admin/payments/{id}", roles: ["payment", "super"], successStatus: 200, response: "Payment", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "SET-01", domain: "settlements", method: "GET", path: "/admin/settlement-transactions", roles: ADMIN_ROLES, successStatus: 200, response: "SettlementTransactionPageDto", query: ["page", "limit", "contractId"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "SET-02", domain: "settlements", method: "GET", path: "/admin/settlement-transactions/{transactionId}", roles: ADMIN_ROLES, successStatus: 200, response: "SettlementTransactionDetailDto", query: ["page", "limit"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "SET-03", domain: "settlements", method: "GET", path: "/admin/settlement-rounds", roles: ADMIN_ROLES, successStatus: 200, response: "SettlementAdminRoundPageDto", query: ["page", "limit", "contractId"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "SET-04", domain: "settlements", method: "POST", path: "/admin/settlement-transactions/{transactionId}/allocations", roles: ADMIN_ROLES, successStatus: 200, response: "SettlementAllocationDto", query: [], body: ["roundId", "amountKrw", "reason", "expectedTransactionVersion", "expectedRoundVersion"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "REP-01", domain: "reports", method: "GET", path: "/admin/reports", roles: ["cs", "super"], successStatus: 200, response: "PaginatedResult<Report>", query: ["page", "limit", "status", "targetType"], body: [], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "REP-02", domain: "reports", method: "GET", path: "/admin/reports/{id}", roles: ["cs", "super"], successStatus: 200, response: "Report", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "REP-03", domain: "reports", method: "POST", path: "/admin/reports/{id}/resolutions", roles: ["cs", "super"], successStatus: 201, response: "Report", query: [], body: ["status", "memo?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "SUP-01", domain: "supports", method: "GET", path: "/admin/supports", roles: ["cs", "super"], successStatus: 200, response: "{items,total,page,limit}", query: ["status", "inquiryType", "page", "limit"], body: [], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "SUP-02", domain: "supports", method: "GET", path: "/admin/supports/{id}", roles: ["cs", "super"], successStatus: 200, response: "Support", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "SUP-03", domain: "supports", method: "POST", path: "/admin/supports/{id}/resolutions", roles: ["cs", "super"], successStatus: 201, response: "Support", query: [], body: ["resolution", "adminNote?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "SUP-04", domain: "supports", method: "POST", path: "/admin/supports/{id}/dismissals", roles: ["cs", "super"], successStatus: 201, response: "Support", query: [], body: ["resolution", "adminNote?"], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "HCR-01", domain: "hostConsultations", method: "GET", path: "/admin/host-consultation-requests", roles: ["cs", "super"], successStatus: 200, response: "{items,total,page,limit,totalPages}", query: ["regionType", "housingType", "status", "page", "limit"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "HCR-02", domain: "hostConsultations", method: "GET", path: "/admin/host-consultation-requests/{id}", roles: ["cs", "super"], successStatus: 200, response: "HostConsultationRequest", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "KRT-01", domain: "hostConsultations", method: "GET", path: "/admin/karrot-consultations", roles: ["cs", "super"], successStatus: 200, response: "KarrotList", query: ["page"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "KRT-02", domain: "hostConsultations", method: "GET", path: "/admin/karrot-consultations/{id}", roles: ["cs", "super"], successStatus: 200, response: "KarrotDetail", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "KRT-03", domain: "hostConsultations", method: "PATCH", path: "/admin/karrot-consultations/{id}/memo", roles: ["cs", "super"], successStatus: 200, response: "KarrotMemo", query: [], body: ["memo", "version"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "KRT-04", domain: "hostConsultations", method: "PATCH", path: "/admin/karrot-consultations/{id}/complete", roles: ["cs", "super"], successStatus: 200, response: "KarrotCompleted", query: [], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "RIN-01", domain: "hostConsultations", method: "GET", path: "/admin/room-intakes", roles: ["cs", "super"], successStatus: 200, response: "RoomIntakeListResponseDto", query: ["status", "page", "limit"], body: [], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "RIN-02", domain: "hostConsultations", method: "GET", path: "/admin/room-intakes/{id}", roles: ["cs", "super"], successStatus: 200, response: "RoomIntakeDetailDto", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "RIN-03", domain: "hostConsultations", method: "PATCH", path: "/admin/room-intakes/{id}/status", roles: ["cs", "super"], successStatus: 200, response: "RoomIntakeStatusResponseDto", query: [], body: ["status", "expectedVersion"], requestSource: "local-controller-supplement", rolesSource: "local-controller" },
  { id: "NOT-01", domain: "notificationLogs", method: "GET", path: "/admin/notification-logs", roles: ["cs", "super"], successStatus: 200, response: "{items,total,page,limit}", query: ["page", "limit"], body: [], requestSource: "production-swagger", rolesSource: "local-controller" },
  { id: "NOT-02", domain: "notificationLogs", method: "GET", path: "/admin/notification-logs/{id}", roles: ["cs", "super"], successStatus: 200, response: "MaskedNotificationLog", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
  { id: "NOT-03", domain: "notificationLogs", method: "POST", path: "/admin/notification-logs/{id}/resend", roles: ["cs", "super"], successStatus: 204, response: "void", query: [], body: [], requestSource: "not-applicable", rolesSource: "local-controller" },
] as const satisfies readonly AdminOperationContract[];

export type AdminOperation = (typeof ADMIN_OPERATIONS)[number];
export type AdminOperationId = (typeof ADMIN_OPERATIONS)[number]["id"];
export type AdminReadOperationId = Extract<
  AdminOperation,
  { readonly method: "GET" }
>["id"];
export type AdminMutationOperationId = Exclude<
  AdminOperationId,
  AdminReadOperationId
>;

export type OperationMutationOperationId = Exclude<
  Extract<AdminOperation, { readonly domain: "operationCustomers" | "operationRooms" | "operationApplications" | "operationContracts" }>,
  { readonly method: "GET" }
>["id"];

export const IDEMPOTENT_OPERATION_IDS = ["OPC-03", "OPR-04", "OCT-02", "SET-04", "HCT-04", "HCT-05", "HCT-06", "HCT-08", "HCT-10"] as const satisfies readonly AdminMutationOperationId[];
