import { z } from "zod";
import { RequestSchema, StatusSchema } from "@/lib/requests/schema";

export { RequestInputSchema as PostRequestSchema } from "@/lib/requests/schema";

export const GetResponseSchema = z.object({
  requests: z.array(RequestSchema),
});
export const PostResponseSchema = RequestSchema;
export const PatchRequestSchema = z.object({ status: StatusSchema });
export const PatchResponseSchema = RequestSchema;
export const ErrorResponseSchema = z.object({
  error: z.string(),
  issues: z
    .array(
      z.object({
        code: z.string(),
        message: z.string(),
        path: z.array(z.union([z.string(), z.number()])),
      }),
    )
    .optional(),
});

export type GetResponse = z.infer<typeof GetResponseSchema>;
export type PostResponse = z.infer<typeof PostResponseSchema>;
export type PatchResponse = z.infer<typeof PatchResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
