import { investigateTicket } from "@/lib/analyst";
import { closeAppDatabase } from "@/lib/db";
// WorkBot in the terminal: `pnpm chat [--provider anthropic|openai]
// [--model id] [--effort low|medium|high] [--temperature 0-1]
// [--max-tokens n]`. Type /help in the chat for its commands.
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { config } from "@/lib/config";
import { investigate } from "@/lib/investigate";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import {
  describeError,
  EFFORTS,
  PROVIDERS,
  type Effort,
  type Provider,
  type ProviderName,
} from "@/lib/providers";
import { createSession, formatCost, type Session } from "@/lib/session";
import { research } from "@/lib/research";
import { SYSTEM_PROMPT } from "@/lib/system-prompt";

const DEFAULT_MAX_TOKENS = 4096;

const HELP = `Commands:
  /model                      list the models
  /model <provider> [model]   switch provider (and model); the conversation carries on
  /model <model>              switch model on the current provider
  /system [text]              show the system prompt, or replace it
  /cost                       tokens and dollars so far
  /investigate <question>     investigate a ticket and cite policy evidence
  /research <question>        research policies and web sources with citations
  /help                       this list
  /exit                       leave`;

function readFlags() {
  const { values } = parseArgs({
    options: {
      provider: { type: "string", default: "anthropic" },
      model: { type: "string" },
      effort: { type: "string" },
      temperature: { type: "string" },
      "max-tokens": { type: "string" },
    },
  });
  const provider = values.provider as ProviderName;
  if (!(provider in PROVIDERS)) {
    throw new Error(
      `--provider must be ${Object.keys(PROVIDERS).join(" or ")}.`,
    );
  }
  if (values.effort && !EFFORTS.includes(values.effort as Effort)) {
    throw new Error(`--effort must be ${EFFORTS.join(", ")}.`);
  }
  const temperature =
    values.temperature === undefined ? undefined : Number(values.temperature);
  if (temperature !== undefined && !(temperature >= 0 && temperature <= 1)) {
    throw new Error("--temperature must be a number from 0 to 1.");
  }
  const maxTokens = Number(values["max-tokens"] ?? DEFAULT_MAX_TOKENS);
  if (!Number.isInteger(maxTokens) || maxTokens < 1) {
    throw new Error("--max-tokens must be a positive whole number.");
  }
  return {
    provider,
    model: values.model,
    settings: {
      maxTokens,
      effort: values.effort as Effort | undefined,
      temperature,
    },
  };
}

/** Providers are created on first use, so a missing key only matters when chosen. */
const providers = new Map<ProviderName, Provider>();
function getProvider(name: ProviderName): Provider {
  const existing = providers.get(name);
  if (existing) return existing;
  const created = PROVIDERS[name]();
  providers.set(name, created);
  return created;
}

function listModels(session: Session): string {
  const { provider, model } = session.current();
  return (Object.keys(PROVIDERS) as ProviderName[])
    .map((name) => {
      let models: string;
      try {
        models = getProvider(name)
          .models.map((m) => {
            const mark = name === provider && m.id === model ? "* " : "  ";
            return `${mark}${m.id}  ($${m.price.input} in / $${m.price.output} out per 1M tokens)`;
          })
          .join("\n");
      } catch (error) {
        models = `  (${describeError(error)})`;
      }
      return `${name}:\n${models}`;
    })
    .join("\n");
}

function switchModel(session: Session, args: string[]): string {
  if (args.length === 0) return listModels(session);
  const [first, second] = args;
  const isProvider = first in PROVIDERS;
  const provider = getProvider(
    isProvider ? (first as ProviderName) : session.current().provider,
  );
  session.use(provider, isProvider ? second : first);
  const { model } = session.current();
  const priced = provider.models.some((m) => m.id === model);
  return `Now on ${provider.name} ${model}.${priced ? "" : " It has no published price, so /cost will leave it out."}`;
}

/** Handles a /command; returns false when the user wants to leave. */
function runCommand(session: Session, line: string): boolean {
  const [command, ...args] = line.trim().split(/\s+/);
  switch (command) {
    case "/exit":
    case "/quit":
      return false;
    case "/help":
      console.log(HELP);
      break;
    case "/cost":
      console.log(formatCost(session.cost()));
      break;
    case "/model":
      console.log(switchModel(session, args));
      break;
    case "/system": {
      const text = line.trim().slice("/system".length).trim();
      if (text) {
        session.setSystem(text);
        console.log(
          "System prompt replaced. It applies from the next message.",
        );
      } else {
        console.log(session.system());
      }
      break;
    }
    default:
      console.log(`Unknown command ${command}. Type /help.`);
  }
  return true;
}

async function runInvestigation(
  question: string,
  selection?: ReturnType<Session["current"]>,
  session?: Session,
) {
  if (!question) throw new Error("Usage: /investigate <question>");
  const model =
    selection?.provider === "anthropic" && config.anthropicApiKey
      ? createAnthropic({ apiKey: config.anthropicApiKey })(selection.model)
      : selection?.provider === "openai" && config.openaiApiKey
        ? createOpenAI({ apiKey: config.openaiApiKey })(selection.model)
        : undefined;
  if (!model) {
    const report = await investigateTicket(question, {
      on: (entry) => {
        const message =
          entry.kind === "thought"
            ? entry.text
            : entry.kind === "tool"
              ? `${entry.name}${entry.failed ? " failed" : ""}`
              : `${entry.outcome} · $${entry.dollars.toFixed(4)}`;
        console.log(`[${entry.at} ${entry.agent}] ${message}`);
      },
    });
    console.log(report.report);
    console.log(`Total cost: $${report.dollars.toFixed(4)}`);
    return;
  }
  const result = await investigate(question, {
    model,
    on: {
      thought: (text) => console.log(text),
      tool: (call) =>
        console.log(
          call.name,
          JSON.stringify(call.input),
          call.isError ? "failed:" : "→",
          JSON.stringify(call.result),
        ),
    },
  });
  if (model && selection) session?.record(selection.model, result.usage);
  console.log(result.report);
}

async function main(): Promise<void> {
  if (process.argv[2] === "/investigate") {
    await runInvestigation(process.argv.slice(3).join(" ").trim());
    return;
  }
  const flags = readFlags();
  const session = createSession({
    provider: getProvider(flags.provider),
    model: flags.model,
    system: SYSTEM_PROMPT,
    settings: flags.settings,
  });
  const { provider, model } = session.current();
  console.log(`WorkBot on ${provider} ${model}. Type /help for commands.\n`);

  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  // Piped input can end while a reply is streaming; don't prompt after that.
  let isOpen = true;
  terminal.on("close", () => {
    isOpen = false;
  });
  const prompt = () => {
    if (isOpen) terminal.prompt();
  };
  terminal.setPrompt("you> ");
  prompt();
  // One line per pass, and each reply is awaited before the next line is
  // read, so questions are answered in the order they arrive.
  for await (const line of terminal) {
    if (line.trim()) {
      if (line.trim().startsWith("/")) {
        let keepGoing = true;
        try {
          if (/^\/investigate(?:\s|$)/.test(line.trim())) {
            await runInvestigation(
              line.trim().slice("/investigate".length).trim(),
              session.current(),
              session,
            );
          } else if (line.trim().startsWith("/research")) {
            const question = line.trim().slice("/research".length).trim();
            if (!question) throw new Error("Usage: /research <question>");
            process.stdout.write("workbot> ");
            await research(question, session.provider(), {
              step(message) {
                process.stdout.write(`\n[${message}]\n`);
              },
              text(delta) {
                process.stdout.write(delta);
              },
              spend(model, usage) {
                session.record(model, usage);
              },
            });
            process.stdout.write("\n");
          } else keepGoing = runCommand(session, line);
        } catch (error) {
          console.log(`[error] ${describeError(error)}`);
        }
        if (!keepGoing) break;
      } else {
        process.stdout.write("workbot> ");
        try {
          await session.send(
            line,
            (text) => process.stdout.write(text),
            (call) => {
              process.stdout.write(
                `\n\x1b[2m[tool ${call.name} ${JSON.stringify(call.input)}${call.isError ? " failed" : ""}]\x1b[0m\n`,
              );
            },
          );
          process.stdout.write("\n");
        } catch (error) {
          console.log(`\n[error] ${describeError(error)}`);
        }
      }
      console.log();
    }
    prompt();
  }
  terminal.close();
  console.log(formatCost(session.cost()));
}

void main()
  .finally(closeAppDatabase)
  .catch((error: unknown) => {
    console.error(describeError(error));
    process.exitCode = 1;
  });
