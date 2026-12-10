import Link from "next/link";
import { RouteState } from "@/components/admin/route-state";
export default function NotFound() {
  return (
    <RouteState
      title="계약을 찾을 수 없습니다"
      description="계약 번호를 확인하거나 목록에서 다시 선택해 주세요."
      code="HOST_CONTRACT_NOT_FOUND"
      action={<Link href="/host-contracts">계약 목록으로</Link>}
    />
  );
}
