import type { Metadata } from "next";
import Link from "next/link";
import { TeamBadge } from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { listPolicies } from "@/lib/policies";

export const metadata: Metadata = { title: "Policies" };

export default async function PoliciesPage() {
  // Policies are files in the repo, so this page is fully static.
  const policies = await listPolicies();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Policies</h1>
        <ul className="flex flex-col divide-y border-y">
          {policies.map((policy) => (
            <li key={policy.slug} className="flex flex-col gap-1 py-4">
              <div className="flex items-center justify-between gap-4">
                <Link
                  href={`/policies/${policy.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {policy.title}
                </Link>
                <TeamBadge team={policy.team} />
              </div>
              <p className="text-sm text-muted-foreground">{policy.summary}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
