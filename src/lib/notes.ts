import { randomUUID } from "node:crypto";
import { query } from "@/lib/db";

export async function saveNote(
  text: string,
): Promise<{ id: string; text: string }> {
  const id = randomUUID();
  await query("insert into notes (id, text) values ($1, $2)", [id, text]);
  return { id, text };
}
