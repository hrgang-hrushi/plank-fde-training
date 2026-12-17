# WorkBot integration security

Ticket tools check the role and workspace supplied by a trusted host before performing I/O. A viewer can read and an agent can save a local draft. Only an admin can access the token vault. Integration payloads remain untrusted data. The CLI accepts a principal from local operator configuration. A public deployment must bind it to an authenticated session before giving a user access.

Credential records use AES-256-GCM with a random nonce and workspace/member authenticated data. Keep encryption keys outside Postgres. Rotation writes a new ciphertext with an explicit key ID. Revocation removes the vault record. GitHub MCP remains read-only and takes a separately provisioned token in the CLI. The vault can be called by a trusted integration host.

The dashboard uses counts and model names. Trace records omit prompt text and hash browser identifiers. The optional hourly workflow deletes traces and failovers after 30 days and rate counters after one day. Without its scheduler an operator must arrange cleanup.

Public training tickets remain visible by design. Use synthetic data. This release tests tool-level authorization and workspace-scoped SQL. Database row-level security, authenticated user enrollment, and multi-channel prompt-injection evaluation remain needed before connecting sensitive tenant data.
