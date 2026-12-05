import "server-only";
import { revalidatePath } from "next/cache";

// These constant patterns cover host/customer histories and online requests
// that the API may automatically cancel when accepting an offline period.
export function refreshRelatedViews() {
  revalidatePath("/operation", "layout");
  for (const path of [
    "/reservations",
    "/reservations/[id]",
    "/contracts",
    "/contracts/[id]",
    "/rooms",
    "/rooms/[id]",
  ])
    revalidatePath(path, "page");
}
