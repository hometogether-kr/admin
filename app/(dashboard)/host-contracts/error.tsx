"use client";
import { RouteState } from "@/components/admin/route-state";
import { Button } from "@/components/ui/button";
export default function HostContractsError({
  unstable_retry,
}: {
  error: Error;
  unstable_retry: () => void;
}) {
  return (
    <RouteState
      title="계약 정보를 불러오지 못했습니다"
      description="계약 기능 활성화와 API 배포 상태를 확인하거나 잠시 후 다시 시도해 주세요."
      code="HOST_CONTRACT_ERROR"
      action={<Button onClick={unstable_retry}>다시 시도</Button>}
    />
  );
}
