import { closeAppDatabase } from "@/lib/db";
import { explain } from "@/lib/explainer";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Usage: pnpm explain "<question>"');
  process.exitCode = 1;
} else {
  void explain(question, {
    trace: ({ stage, event, elapsedMs }) =>
      console.log(`[${elapsedMs}ms ${stage}] ${event}`),
  })
    .then(({ approved, reply }) => {
      console.log(approved ? "APPROVED" : "NOT APPROVED");
      console.log(reply);
      if (!approved) process.exitCode = 1;
    })
    .finally(closeAppDatabase)
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
