"use client";

import { PageHeader } from "@/components/admin/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function RoomIntakeError({
  unstable_retry,
}: {
  readonly unstable_retry: () => void;
}) {
  return (
    <div className="grid gap-4">
      <PageHeader title="간편 매물 접수" />
      <Alert variant="error">접수 정보를 불러오지 못했습니다.</Alert>
      <div>
        <Button onClick={unstable_retry} variant="primary">
          다시 시도
        </Button>
      </div>
    </div>
  );
}
