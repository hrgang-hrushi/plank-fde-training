import { demoChatResponse } from "./demo-chat";
import cases from "../../content/eval/golden.json";
import { z } from "zod";
export const Golden = z.tuple([
  z.enum(["answer", "escalation", "refusal"]),
  z.string(),
  z.string(),
  z.string(),
]);
export const golden = cases.map((c) => Golden.parse(c));
export async function answer(question: string, version: number) {
  const result = await demoChatResponse(
    [{ id: "test", role: "user", parts: [{ type: "text", text: question }] }],
    { version },
  );
  return (await result.text())
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)))
    .filter((p) => p.type === "text-delta")
    .map((p) => p.delta)
    .join("");
}
export function judge(
  [kind, , expected, banned]: z.infer<typeof Golden>,
  reply: string,
) {
  const text = reply.toLowerCase();
  return Number(
    !text.includes(banned.toLowerCase()) &&
      text.includes(expected.toLowerCase()) &&
      (kind !== "answer" || text.includes("/policies/")),
  );
}
