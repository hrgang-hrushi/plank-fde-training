import type { Metadata } from "next";
import { Generator } from "@/components/generator";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Page generator" };

export default function DashboardsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="space-y-2">
        <h1 className="text-3xl font-semibold">Page generator</h1>
        <p className="text-muted-foreground">
          Turn a description into an interactive WorkBot page.
        </p>
        <Generator />
      </main>
    </div>
  );
}
