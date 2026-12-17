# Research framework comparison

Run `DATABASE_URL=memory:// pnpm frameworks` on five company questions. Each adapter searches the local policy index, reads a scoped page, saves a passage and writes a cited report. See [the full runs](../content/eval/framework-results.json). The controller is deterministic. No model chooses tools or writes the answer, so this measures orchestration overhead and source selection only.

| Adapter                         | Correct source and fact | Median milliseconds | Tool calls | Tokens | USD |
| ------------------------------- | ----------------------- | ------------------: | ---------: | -----: | --: |
| LangGraph                       | 5/5                     |                   4 |         20 |      0 |   0 |
| Claude Agent SDK in-process MCP | 5/5                     |                   4 |         20 |      0 |   0 |
| OpenAI Agents Core handoff      | 5/5                     |                   2 |         20 |      0 |   0 |

LangGraph ran first and paid 1,251 ms for cold indexing. Do not rank models from these times. LangGraph requires explicit nodes and state. Its saved finding survived an interrupted writer and resumed on the same thread in tests. An in-memory saver cannot survive loss of the process.

Claude's SDK exposes typed tools over an in-memory MCP transport. It is useful for clients sharing tools, but serialization, lifecycle and errors add work. The local client substitutes for a hosted Claude session. Agents Core separates researcher and writer permissions cleanly. The explicit handoff needs context plumbing and the host still owns persistence.

Choose LangGraph for future resumable research because state is inspectable and recovery is testable. Keep the existing local chat dispatcher for simple questions. Decision D12 in the brain records the boundary.
