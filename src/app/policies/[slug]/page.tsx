import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PolicyMarkdown } from "@/components/policy-markdown";
import { TeamBadge } from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { getPolicy, listPolicies } from "@/lib/policies";

export async function generateStaticParams() {
  const policies = await listPolicies();
  return policies.map((policy) => ({ slug: policy.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const policy = await getPolicy(slug);
  return policy ? { title: policy.title, description: policy.summary } : {};
}

export default async function PolicyPage({
  params,
}: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  const policy = await getPolicy(slug);
  if (!policy) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <Link
          href="/policies"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← All policies
        </Link>
        <header className="flex flex-col gap-3 border-b pb-6">
          <h1 className="text-2xl font-semibold">{policy.title}</h1>
          <p className="text-muted-foreground">{policy.summary}</p>
          <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <dt className="text-muted-foreground">Team</dt>
              <dd>
                <TeamBadge team={policy.team} />
              </dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="text-muted-foreground">Updated</dt>
              <dd>
                <time dateTime={policy.updated}>{policy.updated}</time>
              </dd>
            </div>
          </dl>
        </header>
        <PolicyMarkdown source={policy.body} />
      </main>
    </div>
  );
}
