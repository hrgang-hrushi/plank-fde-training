import { z } from "zod";

const ElementSchema = z.object({
  type: z.string(),
  props: z.record(z.string(), z.unknown()),
  children: z.array(z.string()).optional(),
  on: z.record(z.string(), z.unknown()).optional(),
});

export const GenerateBody = z.object({
  prompt: z.string().trim().min(1).max(500),
  currentSpec: z
    .object({
      root: z.string(),
      elements: z.record(z.string(), ElementSchema),
      state: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});
