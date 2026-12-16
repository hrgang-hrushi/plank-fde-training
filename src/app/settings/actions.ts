"use server";

import { revalidatePath } from "next/cache";
import { forget, forgetAll } from "@/lib/memory";
import { visitorId } from "@/lib/visitor";

export async function forgetMemory(formData: FormData): Promise<void> {
  const visitor = await visitorId();
  const text = formData.get("text");
  if (!visitor || typeof text !== "string" || !text || text.length > 200)
    return;
  await forget(visitor, text);
  revalidatePath("/settings");
}

export async function forgetAllMemories(): Promise<void> {
  const visitor = await visitorId();
  if (!visitor) return;
  await forgetAll(visitor);
  revalidatePath("/settings");
}
