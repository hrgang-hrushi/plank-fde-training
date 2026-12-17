# Workspace configuration

Add a workspace to content/tenants/workspaces.json to set cache age and ordered ticket rules. Case-insensitive first match wins.

```text
rule = "when title contains " JSON-string " then team " team
team = "operations" | "support" | "finance"
```

A model can draft a literal rule offline. Review it as text and add it to the JSON through a PR. Invalid rules stop configuration loading. No generated rule grants permissions or executes code.

Run pnpm entity:generate content/entities/assets.json /tmp/workbot-assets to generate a migration, schema, validation endpoint and form. Run the same command with vendors.json for a second entity. The generated route validates inputs without persisting them. A reviewed adapter must supply authentication and transaction handling before an entity becomes writable.

Keep WorkBot in one deployable. Extract schemas into a workspace package when a second runtime needs them. Provider routes continue to use their existing validated settings.
