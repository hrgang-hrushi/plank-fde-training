import { z } from "zod";
import { RequestSchema } from "@/lib/requests/schema";

export { RequestInputSchema as PostRequestSchema } from "@/lib/requests/schema";

export const GetResponseSchema = z.object({
  requests: z.array(RequestSchema),
});
export const PostResponseSchema = RequestSchema;
export const ErrorResponseSchema = z.object({
  error: z.string(),
  issues: z.array(
    z.object({
      code: z.string(),
      message: z.string(),
      path: z.array(z.union([z.string(), z.number()])),
    }),
  ),
});

export type GetResponse = z.infer<typeof GetResponseSchema>;
export type PostResponse = z.infer<typeof PostResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
