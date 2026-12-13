import type { Metadata } from "next";
import { AdminNav } from "@/components/admin-nav";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin | WorkBot" },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <SiteHeader />
      <div className="flex flex-col gap-6 md:flex-row md:gap-10">
        <aside className="md:w-44 md:shrink-0">
          <AdminNav />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
