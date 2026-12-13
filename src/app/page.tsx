import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 p-6">
      <header className="flex items-center justify-between border-b pb-4">
        <span className="text-lg font-semibold">WorkBot</span>
        <Link
          href="/settings"
          className="text-sm underline-offset-4 hover:underline"
        >
          Settings
        </Link>
      </header>
      <main className="flex flex-col gap-6">
        <p className="text-lg text-muted-foreground">
          WorkBot is an AI work assistant that takes tasks off your plate and
          reports back with finished results.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/settings" className={buttonVariants()}>
            Open settings
          </Link>
          <Link
            href="/api/health"
            className={buttonVariants({ variant: "outline" })}
          >
            Health check
          </Link>
        </div>
      </main>
    </div>
  );
}
