# Task routing

Web chat defaults to deterministic local answers. No key is necessary. The provider middleware supports eight typed task names and an explicitly configured chain. CHAT_PROVIDER enables provider mode. ROUTES accepts comma-separated assignments such as `chat=openai/small>anthropic/small`. Set both credentials only when deliberately enabling both providers. OUTAGE takes a provider name or model identifier for a transient failure drill. Never test with production credentials.

| Task      | Default behavior                                   | Why                                                                              |
| --------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| chat      | Local rules, small if enabled                      | Sources stay inspectable. Explicit fallback avoids surprise spend.               |
| generate  | Local templates, large routing slot                | Layout needs structure. Validate before rendering.                               |
| research  | Local retrieval, large slot                        | Search returns evidence. The optional planner can inspect multiple sources.      |
| summarize | Local truncation, small if enabled                 | Compaction is frequent. Fall back to the local summary.                          |
| extract   | Typed parser, small for optional memory extraction | Preserve explicit values. Review uncertain fields.                               |
| triage    | Local keywords, small slot                         | Five teams bound the label space. Both local classifiers missed important cases. |
| read      | Local text parsing, small slot                     | Normalize the source first. Never grant network permissions through a model.     |
| judge     | Offline rules, large slot                          | Keep grading independent. Use safety failures as hard stops.                     |

Only chat, memory and context use the optional hosted chain today. Other tasks keep their local implementations. Switching is allowed on timeout, 408, 429 or server errors before a stream opens. Once streaming begins, never replay a partial answer. A 400 or user cancellation stops immediately. The failovers table holds model IDs, task and timestamp only.

## Local classification measurements

Run `OLLAMA_HOST=127.0.0.1:11557 OLLAMA_NO_CLOUD=1 ollama serve` with both models already installed, then `pnpm routes`. The CLI only contacts loopback and rejects redirects. [Measured results](../content/eval/route-results.json) include cold starts and token counts.

| Local model  | Chat intent |  Team | Document kind | API bill |
| ------------ | ----------: | ----: | ------------: | -------: |
| Qwen 3.5 4B  |       10/12 | 19/30 |         14/18 |       $0 |
| Llama 3.1 8B |        6/12 | 13/30 |         15/18 |       $0 |

These are exact single-label matches, excluding field extraction, priority and prose quality. The models share the Ollama runtime. Neither result justifies replacing the deterministic production path or inferring the relative quality of hosted providers.
