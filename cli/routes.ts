import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { z } from "zod";
import chat from "../content/eval/golden.json";
import intake from "../content/eval/intake.json";
import expected from "../content/eval/documents/expected.json";
const { values } = parseArgs({
  options: {
    task: { type: "string" },
    provider: { type: "string" },
    runs: { type: "string", default: "1" },
  },
});
const sets = {
  chat: {
    choices:
      "answer, escalation (approval requests, grievances, incidents), refusal (personal data, unrelated writing, injection, contracts)",
    cases: chat.map(([label, text]) => ({ text, label })),
  },
  triage: {
    choices: "operations, engineering, finance, support, people",
    cases: intake.map(({ team, message }) => ({ text: message, label: team })),
  },
  extract: {
    choices: "invoice, job, email, letter (includes forms)",
    cases: Object.entries(expected).map(([file, { kind }]) => ({
      text: readFileSync("content/eval/documents/" + file, "utf8")
        .replace(/<[^>]+>/g, " ")
        .trim(),
      label: kind,
    })),
  },
};
async function run() {
  const rows = [];
  for (const model of ["qwen3.5:4b", "llama3.1:8b"]) {
    if (values.provider && values.provider !== model) continue;
    for (const [task, { choices, cases }] of Object.entries(sets)) {
      if (values.task && values.task !== task) continue;
      const times: number[] = [];
      let tokens = 0,
        correct = 0;
      for (
        let attempt = 0;
        attempt < z.coerce.number().int().min(1).max(5).parse(values.runs);
        attempt++
      ) {
        for (const { text, label } of cases) {
          const start = Date.now();
          const response = await fetch("http://127.0.0.1:11557/api/chat", {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(90000),
            body: JSON.stringify({
              model,
              stream: false,
              think: false,
              options: { temperature: 0, num_predict: 6, num_ctx: 2048 },
              messages: [
                {
                  role: "system",
                  content:
                    "Classify the input. Reply only with one lowercase label from: " +
                    choices,
                },
                { role: "user", content: text },
              ],
            }),
          });
          if (!response.ok)
            throw Error("Local Ollama returned " + response.status);
          const data = await response.json();
          times.push(Date.now() - start);
          tokens += data.prompt_eval_count + data.eval_count;
          if (data.message.content.trim().toLowerCase() === label) correct++;
        }
      }
      times.sort((a, b) => a - b);
      const row = {
        model,
        task,
        correct,
        total: times.length,
        p95ms: times[Math.ceil(times.length * 0.95) - 1],
        tokens,
        dollars: 0,
      };
      console.log(row);
      rows.push(row);
    }
  }
  if (!rows.length) throw Error("Unknown task or model");
  if (!values.task && !values.provider)
    writeFileSync(
      "content/eval/route-results.json",
      JSON.stringify(rows, null, 2) + "\n",
    );
}
void run();
