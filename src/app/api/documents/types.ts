import { z } from "zod";
import { RequestSchema } from "@/lib/requests/schema";
import { DocumentKind } from "@/lib/document-model";
export const Text = z
  .string()
  .trim()
  .min(1)
  .max(20000)
  .refine((t) => !t.includes("\0"));
export const Source = z.union([
  z.object({ text: Text, name: z.string().trim().min(1).max(255).optional() }),
  z.object({ url: z.url().max(2048) }),
]);
export const Filed = z.object({
  request: RequestSchema,
  document: z.object({
    kind: DocumentKind,
    review: z.array(z.string()),
    data: z.record(z.string(), z.unknown()),
  }),
});
export const Invalid = z.object({
  error: z.literal("Invalid request"),
  issues: z.array(z.object({ message: z.string() })),
});
