"use server";
import { visitorId } from "@/lib/visitor";
import { revalidatePath } from "next/cache";
import { advance, receive, review, reminders } from "@/lib/inbox";
import { inngest, enabled } from "@/inngest/client";
import { z } from "zod";
const path = "/admin/inbox";
async function identity() {
  return z.uuid().parse(await visitorId());
}
export async function uploadDocuments(form: FormData) {
  const owner = await identity();
  const files = form.getAll("files");
  if (
    !files.length ||
    files.length > 10 ||
    files.some(
      (f) =>
        !(f instanceof File) ||
        !f.size ||
        f.size > 20000 ||
        f.type !== "text/plain",
    )
  )
    return;
  const ids = await Promise.all(
    (files as File[]).map(async (f) => receive(owner, f.name, await f.text())),
  );
  if (enabled)
    await inngest.send(
      ids.map((id) => ({ name: "document/received", data: { id } })),
    );
  else await Promise.all(ids.map(advance));
  revalidatePath(path);
}
export async function decide(id: string, form: FormData) {
  const approve = form.get("decision") === "approve";
  let patch: unknown = {};
  try {
    if (approve) patch = JSON.parse(String(form.get("fields") || "{}"));
  } catch {
    throw Error("Invalid JSON");
  }
  if ((await review(await identity(), id, approve, patch)) && enabled)
    await inngest.send({ name: "document/reviewed", data: { id, approve } });
  revalidatePath(path);
}
export async function resume() {
  await reminders(await identity());
  revalidatePath(path);
}
