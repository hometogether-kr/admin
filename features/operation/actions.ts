"use server";
import { runAdminMutationAction } from "@/lib/actions/mutation";
import {
  adminActionFailure,
  type AdminDataActionResult,
} from "@/lib/actions/result";
import {
  operatingRoomSchema,
  type OperatingRoom,
} from "@/lib/api/operation-schemas";
import { CUSTOMER_PATH, ROOM_PATH, roomHref } from "./query-state";
import {
  customerCreatedSchema,
  customerInputSchema,
  idSchema,
  linkInputSchema,
  roomInputSchema,
  type CustomerCreated,
} from "./schemas";

export async function registerCustomer(
  requestKey: string,
  _previous: AdminDataActionResult<CustomerCreated>,
  data: FormData,
): Promise<AdminDataActionResult<CustomerCreated>> {
  return runAdminMutationAction("OPC-03", ({ mutateWithData }) => {
    const parsed = customerInputSchema.safeParse(
      Object.fromEntries(
        ["type", "name", "phone", "gender", "address"].map((key) => [
          key,
          data.get(key),
        ]),
      ),
    );
    if (!parsed.success || !idSchema.safeParse(requestKey).success)
      return adminActionFailure(
        "이름·연락처·고객 유형을 확인해 주세요. 게스트는 주소나 커플 성별을 지정할 수 없습니다.",
      );
    return mutateWithData({
      body: parsed.data,
      idempotencyKey: requestKey,
      responseSchema: customerCreatedSchema,
      revalidatePaths: [CUSTOMER_PATH],
      successMessage: "고객을 등록했습니다.",
    });
  });
}
export async function registerRoom(
  hostId: string,
  requestKey: string,
  _previous: AdminDataActionResult<OperatingRoom>,
  data: FormData,
): Promise<AdminDataActionResult<OperatingRoom>> {
  return runAdminMutationAction("OPR-04", ({ mutateWithData }) => {
    const fields = [
      "name",
      "monthlyRentKrw",
      "managementFeeKrw",
      "exitFeeKrw",
      "depositKrw",
      "depositAuto",
      "hostAddress",
    ];
    const parsed = roomInputSchema.safeParse({
      hostId,
      ...Object.fromEntries(fields.map((key) => [key, data.get(key)])),
    });
    if (!parsed.success || !idSchema.safeParse(requestKey).success)
      return adminActionFailure(
        "호스트·방 이름과 금액을 확인해 주세요. 금액은 공란 또는 0~10억 원의 정수입니다.",
      );
    return mutateWithData({
      body: parsed.data,
      idempotencyKey: requestKey,
      responseSchema: operatingRoomSchema,
      revalidatePaths: [
        ROOM_PATH,
        CUSTOMER_PATH,
        `${CUSTOMER_PATH}/${parsed.data.hostId.toLowerCase()}`,
      ],
      successMessage: "운영 방을 등록했습니다.",
    });
  });
}
export async function changeRoomLink(
  id: string,
  _previous: AdminDataActionResult<OperatingRoom>,
  data: FormData,
): Promise<AdminDataActionResult<OperatingRoom>> {
  return runAdminMutationAction("OPR-05", ({ mutateWithData }) => {
    const parsed = linkInputSchema.safeParse({
      id,
      action: data.get("action"),
      expectedVersion: data.get("expectedVersion"),
      siteRoomId: data.get("siteRoomId") ?? "",
    });
    if (!parsed.success)
      return adminActionFailure("연결할 매물·변경할 상태를 확인해 주세요.");
    const { id: roomId, ...body } = parsed.data;
    return mutateWithData({
      pathParameters: { id: roomId },
      body,
      responseSchema: operatingRoomSchema,
      revalidatePaths: [ROOM_PATH, roomHref(roomId)],
      revalidateOnConflict: true,
      successMessage: "운영 방 연결 상태를 변경했습니다.",
    });
  });
}
