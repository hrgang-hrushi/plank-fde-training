"use server";

import { redirect } from "next/navigation";
import { track } from "@/lib/analytics";
import { parseRequestForm, type RequestFormState } from "@/lib/requests/form";
import { createRequest } from "@/lib/requests/store";

export type SubmitState = RequestFormState & { attempt: number };

export async function submitRequest(
  previous: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const parsed = parseRequestForm(formData);
  if (!parsed.ok) return { ...parsed.state, attempt: previous.attempt + 1 };

  const created = await createRequest(parsed.input).catch((error: unknown) => {
    console.error("Could not save request", error);
    return { ok: false } as const;
  });
  if (!created.ok) {
    return {
      errors: { title: ["Could not save the request. Try again."] },
      values: parsed.input,
      attempt: previous.attempt + 1,
    };
  }
  await track("request_submitted", {
    requestId: created.request.id,
    team: created.request.team,
    priority: created.request.priority,
  });
  redirect("/requests");
}
