import { z } from "zod";
import { workspaceOf } from "./workspace-config";
export const Principal = z
  .object({
    member: z.uuid(),
    workspace: z.string(),
    role: z.enum(["viewer", "agent", "admin"]),
  })
  .strict();
export type Principal = z.infer<typeof Principal>;
type Ability = "read" | "draft" | "sync" | "credentials";
const permissions: Record<Principal["role"], readonly Ability[]> = {
  viewer: ["read"],
  agent: ["read", "draft"],
  admin: ["read", "draft", "sync", "credentials"],
};
export function authorize(
  actor: Principal,
  workspace: string,
  ability: Ability,
) {
  const trusted = Principal.parse(actor);
  if (
    trusted.workspace !== workspace ||
    !permissions[trusted.role].includes(ability)
  )
    throw Error("Workspace access denied");
  workspaceOf(workspace);
  return trusted;
}
