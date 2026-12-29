"use client";

import { useActionState, type ReactNode } from "react";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Button } from "@/components/ui/button";
import {
  INITIAL_ADMIN_ACTION_RESULT,
  type AdminActionResult,
} from "@/lib/actions/result";

export function MemberActionForm({
  action,
  children,
  submitLabel,
  variant = "primary",
}: {
  readonly action: (
    previous: AdminActionResult,
    form: FormData,
  ) => Promise<AdminActionResult>;
  readonly children: ReactNode;
  readonly submitLabel: string;
  readonly variant?: "primary" | "destructive";
}) {
  const [result, submit, pending] = useActionState(
    action,
    INITIAL_ADMIN_ACTION_RESULT,
  );

  return (
    <form
      action={submit}
      className="grid gap-3 rounded-panel border border-line-subtle bg-surface p-4"
    >
      {children}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ActionFeedback result={result} />
        <Button loading={pending} type="submit" variant={variant}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
