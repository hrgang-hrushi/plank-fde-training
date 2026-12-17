import { z } from "zod";
import { query } from "./db";
import { summarize, type Scene } from "./video";
const Recording = z.object({
  name: z.string().trim().min(1).max(255),
  seconds: z.number().positive().max(3600),
  scenes: z
    .array(
      z.object({ at: z.number().nonnegative(), text: z.string().max(1500) }),
    )
    .min(1)
    .max(30),
});
export async function saveRecording(id: string, input: unknown) {
  const { name, seconds, scenes } = Recording.parse(input);
  const interval = Math.max(2, Math.ceil(seconds / 30));
  if (scenes.some(({ at }, i) => at !== i * interval || at >= seconds))
    throw new Error("Invalid timestamp");
  await query(
    "insert into recordings(id,request_id,name,seconds,scenes,summary) values($1,$2,$3,$4,$5::jsonb,$6)",
    [
      crypto.randomUUID(),
      z.uuid().parse(id),
      name,
      seconds,
      JSON.stringify(scenes),
      summarize(scenes, seconds, interval),
    ],
  );
}
export function listRecordings(id: string) {
  return query<{
    id: string;
    name: string;
    seconds: number;
    summary: string;
    scenes: Scene[];
    created_at: Date;
  }>(
    "select * from recordings where request_id=$1 order by created_at desc limit 10",
    [id],
  );
}
