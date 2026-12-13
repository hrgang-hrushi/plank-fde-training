import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "WorkBot: requests, status and policies in one place",
  description:
    "WorkBot is where employees file requests to operations, finance, support, engineering and people teams, track their status, and read company policies.",
};

type Capability = {
  title: string;
  body: string;
};

const CAPABILITIES: readonly Capability[] = [
  {
    title: "File a request to the right team",
    body: "Send a request to operations, finance, support, engineering or people, and it lands with the team that handles it.",
  },
  {
    title: "Track and update its status",
    body: "See where every request stands, filter the list, and move a request forward as the work gets done.",
  },
  {
    title: "Read company policies",
    body: "Find the current policies in one place, written plainly, so you know the rules before you ask.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 sm:py-24">
      <header>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          WorkBot
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-neutral-700 sm:text-xl dark:text-neutral-300">
          WorkBot is where employees file requests to the teams that run the
          company, follow them to done, and read the policies behind them.
        </p>
      </header>

      <section aria-labelledby="capabilities-heading" className="mt-16">
        <h2 id="capabilities-heading" className="text-2xl font-semibold">
          What you can do
        </h2>
        <ul className="mt-6 grid gap-6 sm:grid-cols-3">
          {CAPABILITIES.map(({ title, body }) => (
            <li
              key={title}
              className="rounded-lg border border-neutral-200 p-6 dark:border-neutral-800"
            >
              <h3 className="text-lg font-medium">{title}</h3>
              <p className="mt-2 leading-7 text-neutral-700 dark:text-neutral-300">
                {body}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
