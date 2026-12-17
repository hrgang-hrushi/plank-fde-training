"use server";
import { config } from "@/lib/config";
import { query } from "@/lib/db";
import { versions } from "@/lib/prompts";
import { watch } from "@/lib/tracing";
import { revalidatePath } from "next/cache";
import { z } from "zod";
export async function manage(form: FormData) {
  if (!config.promptAdmin || form.get("key") !== config.promptAdmin)
    throw Error("Admin access required");
  switch (form.get("task")) {
    case "add":
      await query("insert into prompts(body,note) values($1,$2)", [
        z.string().trim().min(1).max(5000).parse(form.get("body")),
        z.string().trim().min(1).max(120).parse(form.get("note")),
      ]);
      break;
    case "split": {
      const rows = await versions();
      const shares = rows.map(({ version }) =>
        z.coerce
          .number()
          .int()
          .min(0)
          .max(100)
          .parse(form.get(String(version))),
      );
      if (shares.reduce((a, b) => a + b, 0) !== 100)
        throw Error("Shares must total 100");
      await query(
        "update prompts set share=(($1::jsonb)->>version::text)::int where ($1::jsonb) ? version::text",
        [
          JSON.stringify(
            Object.fromEntries(rows.map((r, i) => [r.version, shares[i]])),
          ),
        ],
      );
      break;
    }
    case "watch":
      await watch();
  }
  revalidatePath("/admin/prompts");
}
