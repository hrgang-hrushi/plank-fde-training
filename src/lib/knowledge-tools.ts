import { z } from "zod";
import { loadPolicies, searchPolicies } from "./policies";
import { tool } from "./tools";

export const searchKnowledgeBase = tool(
  "search_knowledge_base",
  "Find policies matching a question.",
  z.object({ question: z.string().min(1) }),
  ({ question }) => searchPolicies(question),
);

export function readPolicy(onRead?: (source: string) => void) {
  return tool(
    "read_policy",
    "Read a policy by slug.",
    z.object({ slug: z.string() }),
    async ({ slug }) => {
      const policy = (await loadPolicies()).find((item) => item.slug === slug);
      if (!policy) throw new Error("Policy not found.");
      const source = `/policies/${slug}`;
      onRead?.(source);
      return { ...policy, source };
    },
  );
}
