import { z } from "zod";
import { runAgent, type AgentEvents, type AgentLimits } from "./agent";
import { investigate } from "./investigate";
import { tool } from "./tools";

type Agent = "analyst" | "knowledge" | "web";
type Finding = { text: string; source: string };
type Entry = { at: string; agent: Agent } & (
  | { kind: "thought"; text: string }
  | {
      kind: "tool";
      name: string;
      input: unknown;
      result: unknown;
      failed: boolean;
    }
  | { kind: "done"; outcome: string; dollars: number }
);
type WebReader = {
  browse(question: string): Promise<Finding | undefined>;
  read(question: string): Promise<Finding | undefined>;
};

export async function investigateTicket(
  question: string,
  options: {
    on?: (entry: Entry) => void;
    limits?: AgentLimits;
    web?: WebReader;
  } = {},
) {
  const log: Entry[] = [];
  const findings: Finding[] = [];
  const cost: Record<Agent, number> = { analyst: 0, knowledge: 0, web: 0 };
  const record = (entry: Entry) => {
    log.push(entry);
    options.on?.(entry);
  };
  const events = (agent: Agent): AgentEvents => ({
    thought: (text) =>
      record({ at: new Date().toISOString(), agent, kind: "thought", text }),
    tool: ({ name, input, result, isError }) =>
      record({
        at: new Date().toISOString(),
        agent,
        kind: "tool",
        name,
        input,
        result,
        failed: isError,
      }),
  });
  const done = (agent: Agent, outcome: string, dollars: number) => {
    cost[agent] += dollars;
    record({
      at: new Date().toISOString(),
      agent,
      kind: "done",
      outcome,
      dollars,
    });
  };
  const tools = [
    tool(
      "ask_knowledge_base",
      "Investigate the ticket using internal documents.",
      z.object({}),
      async () => {
        const result = await investigate(question, {
          limits: { steps: 8, ms: 20_000 },
          on: events("knowledge"),
        });
        findings.push(...result.findings);
        done("knowledge", result.stopped, result.dollars);
        return result.report;
      },
    ),
    tool(
      "write_report",
      "Return the supported findings.",
      z.object({}),
      () => ({ count: findings.length }),
    ),
  ];
  const web = options.web;
  if (web) {
    tools.push(
      tool(
        "ask_web",
        "Check an authorized external source when policy evidence is insufficient.",
        z.object({}),
        async () => {
          let finding: Finding | undefined;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              finding = await web.browse(question);
              events("web").tool?.({
                name: "browse_site",
                input: { attempt: attempt + 1 },
                result: finding ?? null,
                isError: false,
              });
              break;
            } catch {
              events("web").tool?.({
                name: "browse_site",
                input: { attempt: attempt + 1 },
                result: "Browser request failed.",
                isError: true,
              });
            }
          }
          if (!finding) {
            try {
              finding = await web.read(question);
              events("web").tool?.({
                name: "read_url",
                input: {},
                result: finding ?? null,
                isError: false,
              });
            } catch {
              events("web").tool?.({
                name: "read_url",
                input: {},
                result: "The text fallback failed.",
                isError: true,
              });
            }
          }
          if (finding) findings.push(finding);
          done("web", finding ? "answered" : "no evidence", 0);
          return finding ?? null;
        },
      ),
    );
  }
  const result = await runAgent({
    task: question,
    system:
      "Look up internal evidence before trying an external source, then write a sourced report.",
    tools,
    done: "write_report",
    limits: options.limits,
    on: events("analyst"),
    model(history) {
      if (!history.length)
        return {
          text: "Checking internal policy evidence.",
          call: { toolName: "ask_knowledge_base", input: {} },
        };
      if (
        !findings.length &&
        web &&
        history.at(-1)?.name === "ask_knowledge_base"
      ) {
        return {
          text: "Checking the authorized external source.",
          call: { toolName: "ask_web", input: {} },
        };
      }
      return {
        text: "Writing the investigation report.",
        call: { toolName: "write_report", input: {} },
      };
    },
  });
  done("analyst", result.stopped, result.dollars);
  const heading =
    result.stopped !== "answered"
      ? `The investigation stopped (${result.stopped}) before the report was complete.`
      : findings.length
        ? "Findings"
        : "The available sources did not answer this question.";
  const report = [
    heading,
    ...findings.map(({ text, source }) => `- ${text} (${source})`),
  ].join("\n\n");
  return {
    findings: [...findings],
    report,
    log,
    cost,
    dollars: Object.values(cost).reduce((sum, amount) => sum + amount, 0),
  };
}
