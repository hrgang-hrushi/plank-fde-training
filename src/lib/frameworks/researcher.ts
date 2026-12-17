import { langgraph } from "./langgraph";
import { claude } from "./claude";
import { openai } from "./openai";
import { permitted, calls } from "./tools";
export const frameworks = { langgraph, claude, openai };
export async function research(
  name: keyof typeof frameworks,
  question: string,
) {
  if (!permitted(question)) throw Error("Outside company policy scope");
  const start = performance.now();
  const steps: string[] = [];
  const report = await calls.run(steps, () => frameworks[name](question));
  return {
    name,
    question,
    report,
    ms: Math.round(performance.now() - start),
    calls: steps.length,
    steps,
    tokens: 0,
    dollars: 0,
  };
}
