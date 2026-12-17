import { z } from "zod";

export const VoiceBody = z.object({
  turns: z
    .array(
      z.object({
        role: z.enum(["caller", "workbot"]),
        text: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(5)
    .refine(
      (turns) =>
        turns.at(-1)?.role === "caller" &&
        turns.filter((turn) => turn.role === "caller").length <= 3,
    ),
});
