import { redirect } from "next/navigation";
import { AdminAuthError } from "@/lib/auth/errors";
import type { ReactNode } from "react";
import { requireAuthorizedAdminSession } from "@/lib/auth/authorize";
import { OperationNavigation } from "@/features/operation/ui";
export default async function OperationLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  try {
    await requireAuthorizedAdminSession("OPC-01");
  } catch (error) {
    if (error instanceof AdminAuthError)
      redirect("/auth/refresh?returnTo=%2Foperation");
    throw error;
  }
  return (
    <div className="grid gap-6">
      <OperationNavigation />
      {children}
    </div>
  );
}
