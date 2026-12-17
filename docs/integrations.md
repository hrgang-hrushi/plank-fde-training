# Integration options

| Route      | Setup and schema                                                                   | Credential expiry                                   | Evidence                                                                    |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------- |
| GitHub MCP | Fixed repository and two read tools. WorkBot selects fields before returning data. | Renew the dedicated read credential and retry.      | SDK adapter plus fixture tests. Live OAuth remains a deployment setup step. |
| Nango      | Provider connection and sync definitions can maintain a normalized destination.    | Connection refresh depends on provider and consent. | Documentation comparison.                                                   |
| Composio   | Connected accounts give tools and incoming triggers for a chosen service.          | Reconnect if the required account or grant is lost. | Documentation comparison.                                                   |

The GitHub adapter uses the official remote MCP endpoint and accepts a dedicated read credential. Issue reads are separate from writes. A preview returns a draft immediately. Explicit save keeps a local draft keyed by workspace and UUID, and conflicting reuse fails. It does not post comments. Run fixtures with `pnpm test src/lib/ticket-integration.test.ts`. Set WORKBOT_TICKET_PRINCIPAL to the workspace principal JSON from your trusted local host. To test a provisioned read credential, run `pnpm tickets ticket_status '{"number":101}'`. No setup time is reported for accounts that were not provisioned.

See [GitHub MCP](https://github.com/github/github-mcp-server), [Nango documentation](https://docs.nango.dev/) and [Composio toolkits](https://docs.composio.dev/docs/toolkits).
