import { Suspense } from "react";
import { connection } from "next/server";
import { query } from "@/lib/db";
import runs from "../../../../content/eval/runs.json";
import fleet from "../../../../content/eval/fleet-results.json";
import frameworks from "../../../../content/eval/framework-results.json";
import routes from "../../../../content/eval/route-results.json";
import { Calibration } from "./calibration";
const pct = (n: number) => (n * 100).toFixed(1) + "%";
async function Switches() {
  await connection();
  const [r] = await query<{ count: number }>(
    "select count(*)::int as count from failovers where created_at>=now()-interval '24 hours'",
  );
  return <p>Provider switches in the last 24 hours · {r.count}</p>;
}
export default function Page() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Evaluation results</h1>
        <p className="text-sm text-muted-foreground">
          Recorded offline runs bundled with this release. CI publishes
          subsequent results as workflow artifacts. A safety or required tool
          failure blocks a release regardless of the average.
        </p>
        <Suspense fallback="Loading switches…">
          <Switches />
        </Suspense>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        {["chat", "triage", "extract"].map((task) => {
          const rows = runs.filter((r) => r.task === task && !r.smoke);
          const last = rows.at(-1);
          if (!last) return null;
          return (
            <section className="space-y-2 rounded-lg border p-4" key={task}>
              <h2 className="font-medium capitalize">{task}</h2>
              <p className="text-2xl font-semibold">{pct(last.mean)}</p>
              <p className="text-sm">
                {last.cases} cases · {last.runs} runs
              </p>
              <svg
                viewBox="0 0 120 32"
                className="w-full text-teal-600"
                role="img"
                aria-label={
                  "Full-run scores " + rows.map((r) => pct(r.mean)).join(", ")
                }
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  points={rows
                    .map((r, i) =>
                      [
                        3 + (i * 114) / Math.max(1, rows.length - 1),
                        29 - 26 * r.mean,
                      ].join(","),
                    )
                    .join(" ")}
                />
              </svg>
            </section>
          );
        })}
      </div>
      <section className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <caption className="pb-3 text-left font-semibold">
            Recorded runs · UTC
          </caption>
          <thead>
            <tr>
              {[
                "Time",
                "Task",
                "Route",
                "Set",
                "Score ± 1.96 SE",
                "Hard fails",
              ].map((h) => (
                <th className="pr-4" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs
              .slice()
              .reverse()
              .map((r) => (
                <tr key={r.task + r.at} className="border-t">
                  {[
                    r.at.slice(0, 16).replace("T", " "),
                    r.task,
                    r.route,
                    r.smoke ? "Smoke" : "Full",
                    pct(r.mean) + " ± " + pct(1.96 * r.se),
                    r.hard,
                  ].map((v, i) => (
                    <td className="py-2 pr-4" key={i}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Independent local judge</h2>
        <p>
          Grade the examples before seeing the model scores. This diagnostic
          does not block a release.
        </p>
        <Calibration />
      </section>
      <section>
        <h2 className="font-semibold">
          Framework checks · fixed tool sequence
        </h2>
        {[...new Set(frameworks.map((r) => r.name))].map((name) => {
          const rows = frameworks.filter((r) => r.name === name);
          return (
            <p key={name}>
              {name} · {rows.filter((r) => r.ok).length}/{rows.length} correct ·{" "}
              {rows.reduce((s, r) => s + r.calls, 0)} calls
            </p>
          );
        })}
      </section>
      <section>
        <h2 className="font-semibold">Local classification · exact labels</h2>
        {routes.map((r) => (
          <p key={r.model + r.task}>
            {r.model} · {r.task} · {r.correct}/{r.total} · p95 {r.p95ms} ms
          </p>
        ))}
      </section>
      <section>
        <h2 className="font-semibold">Retrieval fleet</h2>
        <p>
          {fleet.workers} local workers · {fleet.passed}/{fleet.cases} passed ·{" "}
          {fleet.first} first results · p90 {fleet.p90ms} ms
        </p>
      </section>
    </div>
  );
}
