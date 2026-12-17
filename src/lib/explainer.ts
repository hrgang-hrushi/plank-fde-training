import { investigate } from "./investigate";

type Finding = { text: string; source: string };
type Stage = "researcher" | "writer" | "editor";
type Trace = { stage: Stage; elapsedMs: number; event: string };
type Review = { approved: true } | { approved: false; edits: string[] };

type Stages = {
  research(
    question: string,
    record: (event: string) => void,
  ): Promise<Finding[]>;
  write(
    question: string,
    findings: readonly Finding[],
    edits: readonly string[],
  ): Promise<string>;
  review(reply: string, findings: readonly Finding[]): Promise<Review>;
};

const local: Stages = {
  async research(question, record) {
    const result = await investigate(question, {
      on: { tool: (call) => record(call.name) },
    });
    return result.findings;
  },
  async write(_question, findings) {
    return findings
      .map(({ text, source }) => `${text} [${source}]`)
      .join("\n\n");
  },
  async review(reply, findings) {
    const expected = findings
      .map(({ text, source }) => `${text} [${source}]`)
      .join("\n\n");
    return reply && reply === expected
      ? { approved: true }
      : {
          approved: false,
          edits: [
            "1. Use only the exact policy excerpts and their source links.",
          ],
        };
  },
};

export async function explain(
  question: string,
  on: { trace?(event: Trace): void; text?(text: string): void } = {},
  stages: Stages = local,
) {
  const trace: Trace[] = [];
  const start = performance.now();
  let turns = 0;
  let reply = "";
  const record = (stage: Stage, event: string) => {
    const entry = {
      stage,
      event,
      elapsedMs: Math.round(performance.now() - start),
    };
    trace.push(entry);
    on.trace?.(entry);
  };
  const finish = (approved: boolean, text: string) => {
    on.text?.(text);
    return { approved, reply: text, trace, cost: 0, turns };
  };
  try {
    record("researcher", "start");
    turns++;
    const findings = await stages.research(question, (event) =>
      record("researcher", event),
    );
    if (
      !findings.length ||
      findings.some(
        ({ text, source }) =>
          !text.trim() ||
          !/^(?:\/policies\/[a-z0-9-]+|(?:faq|manuals|it|people)\/[a-z0-9-]+#\d+)$/.test(
            source,
          ),
      )
    ) {
      return finish(
        false,
        "No usable cited policy evidence was found. A person should review the question.",
      );
    }
    let edits: string[] = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      record("writer", attempt ? "revise" : "draft");
      turns++;
      reply = await stages.write(question, findings, edits);
      record("editor", "review");
      turns++;
      const review = await stages.review(reply, findings);
      if (review.approved) return finish(true, reply);
      edits = review.edits;
      if (
        !edits.length ||
        edits.some((edit, index) => !edit.startsWith(`${index + 1}. `))
      ) {
        return finish(
          false,
          `Not approved. The editor did not provide numbered edits.\n\n${reply}`,
        );
      }
    }
    return finish(false, `Not approved.\n\n${reply}\n\n${edits.join("\n")}`);
  } catch {
    return finish(
      false,
      `Not approved. A pipeline stage failed.\n\n${reply}`.trim(),
    );
  }
}
