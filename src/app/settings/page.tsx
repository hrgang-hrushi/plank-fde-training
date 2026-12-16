import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { listMemories, type MemoryFact } from "@/lib/memory";
import { visitorId } from "@/lib/visitor";
import { forgetAllMemories, forgetMemory } from "./actions";

const kinds: { kind: MemoryFact["kind"]; label: string }[] = [
  { kind: "preference", label: "Preferences" },
  { kind: "entity", label: "People, teams, and systems" },
  { kind: "case", label: "Cases" },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
      <SiteHeader />
      <main className="max-w-2xl space-y-5">
        <div>
          <h1 className="text-2xl font-semibold">Memory settings</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            WorkBot saves facts you tell it so future conversations can use
            them. Your browser cookie identifies these memories.
          </p>
        </div>
        <Suspense fallback={<p>Loading memories…</p>}>
          <MemoryList />
        </Suspense>
      </main>
    </div>
  );
}

async function MemoryList() {
  const visitor = await visitorId();
  if (!visitor) return <p>Open Chat first to create your visitor identity.</p>;
  const memories = await listMemories(visitor);
  if (!memories.length)
    return (
      <p className="text-sm text-muted-foreground">
        No saved memories yet. Tell WorkBot your team or how you prefer answers.
      </p>
    );
  return (
    <div className="space-y-6">
      {kinds.map(({ kind, label }) => {
        const group = memories.filter((memory) => memory.kind === kind);
        if (!group.length) return null;
        return (
          <section key={kind} aria-labelledby={`${kind}-heading`}>
            <h2 id={`${kind}-heading`} className="mb-2 font-semibold">
              {label}
            </h2>
            <ul className="divide-y rounded-xl border">
              {group.map((memory) => (
                <li
                  key={memory.text}
                  className="flex items-center justify-between gap-4 p-3 text-sm"
                >
                  <span>{memory.text}</span>
                  <form action={forgetMemory}>
                    <input type="hidden" name="text" value={memory.text} />
                    <button
                      className="rounded-lg border px-3 py-1.5 hover:bg-muted"
                      aria-label={`Forget ${memory.text}`}
                    >
                      Forget
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <form action={forgetAllMemories}>
        <button className="rounded-lg border px-4 py-2 text-sm hover:bg-muted">
          Forget all memories
        </button>
      </form>
    </div>
  );
}
