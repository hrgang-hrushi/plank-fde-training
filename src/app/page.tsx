import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <p className="text-lg text-muted-foreground">
          WorkBot is an AI work assistant that takes tasks off your plate and
          reports back with finished results.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/chat" className={buttonVariants()}>
            Chat with WorkBot
          </Link>
          <Link
            href="/dashboards"
            className={buttonVariants({ variant: "outline" })}
          >
            Generate a page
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
