import { z } from "zod";
import { listPolicies } from "@/lib/policies";
import type { Provider, Usage } from "@/lib/providers";
import { config } from "@/lib/config";
import { readPage, searchWeb } from "@/lib/web";

const Plan = z.object({
  policies: z.array(z.string()).max(3),
  searches: z.array(z.string()).max(3),
});
export type ResearchEvents = {
  step(message: string): void;
  text(delta: string): void;
  spend(model: string, usage: Usage): void;
};

async function call(
  provider: Provider,
  model: string,
  system: string,
  prompt: string,
  on: ResearchEvents,
  stream = false,
): Promise<string> {
  let answer = "";
  const usage = await provider.stream(
    {
      model,
      system,
      messages: [{ role: "user", content: prompt }],
      maxTokens: 2048,
    },
    (delta) => {
      answer += delta;
      if (stream) on.text(delta);
    },
  );
  on.spend(model, usage);
  return answer;
}

/** Plan, gather, extract, then write a source-cited answer. */
export async function research(
  question: string,
  provider: Provider,
  on: ResearchEvents,
): Promise<string> {
  const small = provider.models[0].id;
  const large = provider.models[1]?.id ?? small;
  const policies = await listPolicies();
  on.step("Planning sources");
  const prompt = `Question: ${question}\nAvailable policy slugs and summaries: ${JSON.stringify(policies.map(({ slug, summary }) => ({ slug, summary })))}\nReturn JSON only: {"policies": [up to 3 exact relevant slugs], "searches": [up to 3 specific web queries, only when external information is needed]}.`;
  let plan: z.infer<typeof Plan> | undefined;
  let feedback = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await call(
      provider,
      small,
      "Choose sources for a research question. Return valid JSON only.",
      prompt + feedback,
      on,
    );
    try {
      plan = Plan.parse(JSON.parse(response));
      if (
        plan.policies.some(
          (slug) => !policies.some((policy) => policy.slug === slug),
        )
      )
        throw new Error("Unknown policy slug.");
      break;
    } catch (error) {
      feedback = `\nYour previous response was invalid: ${error instanceof Error ? error.message : String(error)}. Try again with JSON only.`;
    }
  }
  if (!plan) throw new Error("Could not make a valid research plan.");
  on.step("Reading sources");
  const sources: { label: string; url: string; text: string }[] =
    plan.policies.map((slug) => {
      const policy = policies.find((item) => item.slug === slug)!;
      return {
        label: policy.title,
        url: `/policies/${slug}`,
        text: policy.body,
      };
    });
  if (config.braveSearchKey) {
    const results = await Promise.all(
      plan.searches.map((query) => searchWeb(query)),
    );
    const first = results.flatMap((items) => items.slice(0, 1)).slice(0, 3);
    const pages = await Promise.all(
      first.map(async (result) => {
        try {
          return {
            label: result.title,
            url: result.url,
            text: await readPage(result.url),
          };
        } catch {
          return {
            label: result.title,
            url: result.url,
            text: result.description,
          };
        }
      }),
    );
    sources.push(...pages);
  }
  if (!sources.length) throw new Error("No sources found for this question.");
  const indexed = sources.map((source, i) => ({ number: i + 1, ...source }));
  on.step("Extracting facts");
  const notes = await call(
    provider,
    large,
    "Extract only facts relevant to the question. Preserve each source number. Do not invent facts.",
    `Question: ${question}\nSources: ${JSON.stringify(indexed)}`,
    on,
  );
  on.step("Writing report");
  return call(
    provider,
    large,
    "Answer using the supplied notes only. Put a numbered citation like [1] after every factual sentence. End with a Sources section listing each cited number and its URL. If the sources do not answer the question, say so.",
    `Question: ${question}\nNotes: ${notes}\nSource list: ${JSON.stringify(indexed.map(({ number, label, url }) => ({ number, label, url })))}`,
    on,
    true,
  );
}
