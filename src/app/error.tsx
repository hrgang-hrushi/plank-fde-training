"use client"; // Error boundaries must be Client Components.

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** The digest Next.js gives a server error, to match it in the server logs. */
function digestOf(error: unknown): string | undefined {
  if (error instanceof Error && "digest" in error) {
    return typeof error.digest === "string" ? error.digest : undefined;
  }
  return undefined;
}

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = digestOf(error);
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        WorkBot couldn&apos;t load this page. Try again in a moment.
      </p>
      {digest ? (
        <p className="text-sm text-muted-foreground">
          Error reference: <code>{digest}</code>
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/" className="self-center underline underline-offset-4">
          Back home
        </Link>
      </div>
    </main>
  );
}
