import { z } from "zod";
import bundled from "../../content/tenants/workspaces.json";
const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const team = z.enum(["operations", "support", "finance"]);
export function parseRule(input: string) {
  const parts =
    /^when title contains ("(?:[^"\\]|\\.){1,100}") then team (operations|support|finance)$/.exec(
      input,
    );
  if (!parts) throw Error("Invalid rule");
  const needle = z.string().trim().min(1).max(60).parse(JSON.parse(parts[1]));
  return { needle: needle.toLowerCase(), team: team.parse(parts[2]) };
}
const workspace = z
  .object({
    id,
    cacheSeconds: z.number().int().min(1).max(86400),
    rules: z
      .array(
        z.string().transform((s, ctx) => {
          try {
            return parseRule(s);
          } catch {
            ctx.issues.push({
              code: "custom",
              message: "Invalid rule",
              input: s,
            });
            return z.NEVER;
          }
        }),
      )
      .max(20),
  })
  .strict();
export function compileWorkspaces(input: unknown) {
  const specs = z.array(workspace).min(1).parse(input);
  const configs = new Map(specs.map((spec) => [spec.id, spec]));
  if (configs.size !== specs.length) throw Error("Duplicate workspace");
  return configs;
}
const workspaces = compileWorkspaces(bundled);
export function workspaceOf(key: string) {
  const value = workspaces.get(key);
  if (!value) throw Error("Unknown workspace");
  return value;
}
export function routeTicket(key: string, title: string) {
  const match = workspaceOf(key).rules.find((r) =>
    title.toLowerCase().includes(r.needle),
  );
  return match?.team ?? "operations";
}
