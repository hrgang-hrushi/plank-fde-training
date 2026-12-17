"use server";

import { revalidatePath } from "next/cache";
import { refresh } from "next/cache";
import { investigateTicket } from "@/lib/analyst";
import { saveReport } from "@/lib/reports";
import { track } from "@/lib/analytics";
import {
  getRequest,
  updateRequestAssignee,
  updateRequestStatus,
} from "@/lib/requests/store";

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
  } else if (result.from !== result.request.status) {
    // A repeated submit (e.g. a double click) is allowed but changes nothing.
    await track("request_status_changed", {
      requestId: result.request.id,
      team: result.request.team,
      from: result.from,
      to: result.request.status,
    });
  }
  refresh();
}

/**
 * The assignee form on the detail page, bound to a request id. An empty or
 * missing field clears the assignee. A refused update still refreshes.
 */
export async function changeAssignee(
  id: string,
  formData: FormData,
): Promise<void> {
  const assignee = formData.get("assignee") ?? "";
  const result = await updateRequestAssignee(id, assignee);
  if (!result.ok) {
    console.error("Could not change request assignee", { id, result });
  }
  refresh();
}

export async function investigateRequest(id: string): Promise<void> {
  const request = await getRequest(id);
  if (!request) return;
  const result = await investigateTicket(
    [request.title, request.details].filter(Boolean).join("\n"),
  );
  const saved = await saveReport(id, result);
  if (saved)
    await track("request_investigated", {
      requestId: id,
      dollars: result.dollars,
    });
  refresh();
}

import { saveRecording } from "@/lib/recordings";
export async function attachRecording(id: string, input: unknown) {
  await saveRecording(id, input);
  revalidatePath("/requests/" + id);
}
