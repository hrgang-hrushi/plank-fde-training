import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { query } from "./db";
import { authorize, type Principal } from "./workspace-access";

export type VaultKey = { id: string; secret: Buffer };
function context(actor: Principal) {
  return Buffer.from(JSON.stringify([actor.workspace, actor.member]));
}
export async function saveToken(
  actor: Principal,
  key: VaultKey,
  token: string,
) {
  authorize(actor, actor.workspace, "credentials");
  if (!token || token.length > 8192) throw Error("Invalid credential");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key.secret, nonce);
  cipher.setAAD(context(actor));
  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);
  const envelope = Buffer.concat([
    nonce,
    cipher.getAuthTag(),
    ciphertext,
  ]).toString("base64");
  await query(
    `insert into integration_vault(workspace,member,key_id,envelope) values($1,$2,$3,$4)
 on conflict(workspace,member) do update set key_id=excluded.key_id,envelope=excluded.envelope`,
    [actor.workspace, actor.member, key.id, envelope],
  );
}
export async function loadToken(
  actor: Principal,
  keys: ReadonlyMap<string, Buffer>,
) {
  authorize(actor, actor.workspace, "credentials");
  const [entry] = await query<{ key_id: string; envelope: string }>(
    "select key_id,envelope from integration_vault where workspace=$1 and member=$2",
    [actor.workspace, actor.member],
  );
  if (!entry) return null;
  const secret = keys.get(entry.key_id);
  if (!secret) throw Error("Credential key unavailable");
  const payload = Buffer.from(entry.envelope, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    secret,
    payload.subarray(0, 12),
  );
  decipher.setAAD(context(actor));
  decipher.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([
    decipher.update(payload.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
export async function revokeToken(actor: Principal) {
  authorize(actor, actor.workspace, "credentials");
  await query(
    "delete from integration_vault where workspace=$1 and member=$2",
    [actor.workspace, actor.member],
  );
}
