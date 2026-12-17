import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { notifications } from "@/lib/inbox";
import { traceSummary } from "@/lib/tracing";
import { versions } from "@/lib/prompts";
import { config } from "@/lib/config";
import { manage } from "./actions";
export default function Page() {
  return (
    <Suspense fallback="Loading metrics…">
      <Dashboard />
    </Suspense>
  );
}
async function Dashboard() {
  await connection();
  const stats = await traceSummary(24);
  const rows = await versions();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Chat · last 24 hours</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Object.entries(stats).map(([key, value]) => (
          <div key={key} className="rounded border p-3">
            <dt className="capitalize">{key}</dt>
            <dd className="text-xl font-semibold">
              {key === "dollars"
                ? "$" + value.toFixed(4)
                : key.startsWith("p")
                  ? Math.round(value) + " ms"
                  : value}
            </dd>
          </div>
        ))}
      </dl>
      <p>Unpriced calls are excluded from spending. Cached counts tokens.</p>
      <h2 className="font-semibold">Ops alerts</h2>
      {(await notifications("ops")).map((n) => (
        <p key={n.ref}>{n.message}</p>
      ))}
      <h2 className="font-semibold">Prompt versions</h2>
      <form action={manage} className="space-y-4">
        {rows.map((r) => (
          <label key={r.version} className="block">
            v{r.version} · {r.note}{" "}
            <input
              name={String(r.version)}
              type="number"
              className="w-20 rounded border p-1"
              min={0}
              max={100}
              defaultValue={r.share}
              disabled={!config.promptAdmin}
            />{" "}
            %
          </label>
        ))}
        {config.promptAdmin ? (
          <>
            <input
              name="key"
              type="password"
              placeholder="Admin key"
              aria-label="Admin key"
              required
              className="rounded border p-2"
            />{" "}
            <Button name="task" value="split">
              Save split
            </Button>{" "}
            <Button name="task" value="watch">
              Check alerts
            </Button>
            <textarea
              name="body"
              aria-label="Prompt text"
              placeholder="New prompt"
              className="block w-full rounded border p-2"
            />
            <input
              name="note"
              aria-label="Version note"
              placeholder="Public version note"
              className="rounded border p-2"
            />{" "}
            <Button name="task" value="add">
              Add at 0%
            </Button>
          </>
        ) : (
          <p>Read-only. Prompt edits require an admin key.</p>
        )}
      </form>
    </div>
  );
}
