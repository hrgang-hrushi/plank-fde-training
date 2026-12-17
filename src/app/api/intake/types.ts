import { z } from "zod";
export const IntakeBody = z.object({
  message: z.string().trim().min(10).max(10_000),
});
