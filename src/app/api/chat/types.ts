import { z } from "zod";

export const ChatBody = z.object({
  id: z.string().min(1).max(100),
  messages: z.array(z.unknown()).min(1).max(40),
});
