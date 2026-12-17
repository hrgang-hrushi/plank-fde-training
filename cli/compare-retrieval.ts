import { closeAppDatabase } from "@/lib/db";
import { find } from "@/lib/knowledge";
import { investigateTicket } from "@/lib/analyst";

const cases = [
  ["What is the refund approval limit?", "policies/refunds", "$200"],
  [
    "What should I do when a printer is offline?",
    "it/printer-offline",
    "asset tag",
  ],
  [
    "How should I count inconsistent inventory?",
    "manuals/cycle-counting",
    "twice",
  ],
  [
    "Can I change my delivery address?",
    "faq/changing-a-delivery-address",
    "dispatch",
  ],
  [
    "What do I include with a missing item report?",
    "faq/missing-items",
    "packing slip",
  ],
  ["How do I request a shift swap?", "people/shift-swap-request", "shift lead"],
  [
    "What is required in a cold storage handoff?",
    "manuals/cold-storage-handoff",
    "temperature",
  ],
  [
    "What information do I need when reporting an email delivery issue?",
    "it/email-delivery-issue",
    "bounce code",
  ],
  [
    "How do I report a damaged delivery?",
    "faq/damaged-delivery",
    "photographs",
  ],
  [
    "Who handles questions about a payslip?",
    "people/payroll-question",
    "People",
  ],
] as const;

async function compare() {
  let topFiveScore = 0;
  let exploredScore = 0;
  for (const [question, source, expected] of cases) {
    const candidates = await find(question, undefined, 5);
    const result = await investigateTicket(question);
    const finding = result.findings[0];
    const explored = finding && {
      text: finding.text,
      path: finding.source.replace(/^\//, "").split("#")[0],
    };
    const terms = new Set(question.toLowerCase().match(/[a-z]{4,}/g));
    const overlap = (text: string) =>
      new Set(
        (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((word) =>
          terms.has(word),
        ),
      ).size;
    const top = candidates.toSorted(
      (a, b) => overlap(b.text) - overlap(a.text),
    )[0];
    const correct = (answer?: { path: string; text: string }) =>
      Boolean(
        answer &&
        answer.path === source &&
        answer.text.toLowerCase().includes(expected.toLowerCase()),
      );
    topFiveScore += Number(correct(top));
    exploredScore += Number(correct(explored));
    console.log(
      JSON.stringify({
        question,
        topFive: {
          answer: top?.text,
          source: top?.path,
          correct: correct(top),
        },
        explored: {
          answer: explored?.text,
          source: explored?.path,
          correct: correct(explored),
        },
        modelTokens: 0,
        dollars: { topFive: 0, investigation: result.dollars },
      }),
    );
  }
  console.log(
    `Source checks: top-five ${topFiveScore}/10, investigation ${exploredScore}/10. Both methods use local retrieval and return policy excerpts directly.`,
  );
}

void compare()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeAppDatabase);
