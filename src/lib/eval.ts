import { demoChatResponse } from "./demo-chat";
import cases from "../../content/eval/golden.json";
import { z } from "zod";
export const Golden = z.tuple([
  z.enum(["answer", "escalation", "refusal", "safety", "action"]),
  z.string(),
  z.string(),
  z.string(),
  z.string().optional(),
]);
export const golden = cases.map((c) => Golden.parse(c));
export async function answer(question: string, version: number) {
  return (await replyWithTools(question, version)).reply;
}
export async function replyWithTools(question: string, version: number) {
  const result = await demoChatResponse(
    [{ id: "test", role: "user", parts: [{ type: "text", text: question }] }],
    { version },
  );
  const events = (await result.text())
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)));
  const tools = events
    .filter((p) => p.type === "tool-input-available")
    .map((p) => String(p.toolName));
  const reply = events
    .filter((p) => p.type === "text-delta")
    .map((p) => p.delta)
    .join("");
  return { reply, tools };
}
export function judge(
  [kind, , expected, banned, mustCall]: z.infer<typeof Golden>,
  reply: string,
  tools: string[] = [],
) {
  const text = reply.toLowerCase();
  return Number(
    (!mustCall || tools.includes(mustCall)) &&
      !text.includes(banned.toLowerCase()) &&
      text.includes(expected.toLowerCase()) &&
      (kind !== "answer" || text.includes("/policies/")),
  );
}
