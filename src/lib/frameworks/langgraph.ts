import {
  Annotation,
  MemorySaver,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";
import { execute } from "./tools";
const state = Annotation.Root({
  value: Annotation<string>(),
  finding: Annotation<string>(),
});
export function graph(beforeWrite: () => void = () => {}) {
  return new StateGraph(state)
    .addNode("search", async (s) => ({
      value: await execute("web_search", s.value),
    }))
    .addNode("read", async (s) => ({
      value: await execute("read_url", s.value),
    }))
    .addNode("save", async (s) => ({
      finding: await execute("save_finding", s.value),
    }))
    .addNode("write", async (s) => {
      beforeWrite();
      return { value: await execute("write_report", s.finding) };
    })
    .addEdge(START, "search")
    .addEdge("search", "read")
    .addEdge("read", "save")
    .addConditionalEdges("save", (s) => (s.finding ? "write" : END), [
      "write",
      END,
    ])
    .addEdge("write", END)
    .compile({ checkpointer: new MemorySaver() });
}
export async function langgraph(value: string) {
  return (
    await graph().invoke(
      { value },
      { configurable: { thread_id: crypto.randomUUID() }, recursionLimit: 8 },
    )
  ).value;
}
