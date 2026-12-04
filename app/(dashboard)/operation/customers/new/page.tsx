import { randomUUID } from "node:crypto";
import { PageHeader } from "@/components/admin/page-header";
import { CustomerForm } from "@/features/operation/customer-form";
export default function NewCustomerPage() {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="운영 고객 등록"
        description="같은 연락처가 있으면 등록 결과에 기존 고객 후보를 안내합니다."
      />
      <CustomerForm requestKey={randomUUID()} />
    </div>
  );
}
