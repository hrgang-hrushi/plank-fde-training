"use server";

import { refresh } from "next/cache";
import { updateRequestStatus } from "@/lib/requests/store";

/**
 * Bound to a request id and target status by each button on the detail page.
 * Both arrive from the client, so updateRequestStatus validates them. A
 * refused update (e.g. a stale page) still refreshes, so the page shows the
 * request as it really is.
 */
export async function changeStatus(id: string, status: string): Promise<void> {
  const result = await updateRequestStatus(id, status);
  if (!result.ok) {
    console.error("Could not change request status", { id, status, result });
  }
  refresh();
}
