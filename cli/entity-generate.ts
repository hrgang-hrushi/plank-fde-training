import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
const identifier = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,29}$/)
  .refine((s) => !["id", "schema", "workspace"].includes(s));
const [manifest, folder] = process.argv.slice(2);
if (!manifest || !folder)
  throw Error("Usage: pnpm entity:generate <manifest.json> <new folder>");
const { name, fields } = z
  .object({
    name: identifier,
    fields: z
      .array(
        z.object({ name: identifier, max: z.number().int().min(1).max(1000) }),
      )
      .min(1)
      .max(12),
  })
  .parse(JSON.parse(readFileSync(manifest, "utf8")));
if (new Set(fields.map((f) => f.name)).size !== fields.length)
  throw Error("Duplicate field");
mkdirSync(folder);
const save = (file: string, body: string) =>
  writeFileSync(join(folder, file), body + "\n", { flag: "wx" });
save(
  "migration.sql",
  `create table "${name}" (workspace text not null,id uuid not null,${fields.map((f) => `"${f.name}" text not null check(char_length("${f.name}") between 1 and ${f.max})`).join(",")},primary key(workspace,id));`,
);
save(
  "schema.ts",
  'import { z } from "zod";\nexport const schema=z.object({' +
    fields
      .map(
        (f) =>
          JSON.stringify(f.name) +
          ":z.string().trim().min(1).max(" +
          f.max +
          ")",
      )
      .join(",") +
    "}).strict();",
);
save(
  "route.ts",
  'import {schema} from "./schema";\nexport async function POST(request:Request){\n  try {\n    const data=schema.safeParse(request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")?Object.fromEntries(await request.formData()):await request.json());\n    if(data.success)return Response.json(data.data);\n  } catch {}\n  return Response.json({error:"Invalid input"},{status:400});\n}',
);
save(
  "form.tsx",
  'export default function Form(){return <form method="post">' +
    fields
      .map(
        (f) =>
          "<label>" +
          f.name +
          ' <input name="' +
          f.name +
          '" required maxLength={' +
          f.max +
          "}/></label>",
      )
      .join("") +
    '<button type="submit">Validate</button></form>}',
);
