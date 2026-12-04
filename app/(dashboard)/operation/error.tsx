"use client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
export default function OperationError({
  unstable_retry,
}: {
  readonly unstable_retry: () => void;
}) {
  return (
    <div className="grid gap-4">
      <Alert variant="error">
        운영 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
      </Alert>
      <Button onClick={unstable_retry}>다시 시도</Button>
    </div>
  );
}
