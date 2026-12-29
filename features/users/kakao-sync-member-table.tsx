import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { TableShell } from "@/components/ui/table-shell";
import { CopyableUserId } from "./copyable-user-id";
import { displayOptionalText, formatUserDate } from "./formatters";
import type { MemberPage } from "./kakao-sync-contracts";

const connection = {
  UNCONNECTED: { label: "연결 전", variant: "neutral" },
  PENDING: { label: "보완 필요", variant: "warning" },
  CONNECTED: { label: "연결 완료", variant: "success" },
} as const;

export function KakaoSyncMemberTable({
  users,
}: {
  readonly users: MemberPage["items"];
}) {
  return (
    <TableShell
      caption="회원 목록"
      columns={[
        { key: "name", label: "이름" },
        { key: "phone", label: "연락처" },
        { key: "joined", label: "최초 가입일" },
        { key: "status", label: "연결 상태" },
        { key: "id", label: "회원번호", kind: "identifier" },
      ]}
      empty="검색 조건에 맞는 회원이 없습니다."
      rows={users.map((user) => ({
        key: user.id,
        cells: [
          <Link
            className="admin-focus font-semibold text-brand underline-offset-4 hover:underline"
            href={`/users/${user.id}`}
            key="name"
            prefetch={false}
          >
            {displayOptionalText(user.name)}
          </Link>,
          displayOptionalText(user.phone ?? user.email),
          <time key="joined" dateTime={user.joinedAt}>
            {formatUserDate(user.joinedAt)}
          </time>,
          <Badge
            key="status"
            variant={connection[user.connectionStatus].variant}
          >
            {connection[user.connectionStatus].label}
          </Badge>,
          <CopyableUserId key="id" value={user.id} />,
        ],
      }))}
    />
  );
}
