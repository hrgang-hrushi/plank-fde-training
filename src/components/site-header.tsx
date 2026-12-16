import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="flex items-start justify-between gap-4 border-b pb-4">
      <Link href="/" className="text-lg font-semibold">
        WorkBot
      </Link>
      <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm">
        <Link href="/chat" className="underline-offset-4 hover:underline">
          Chat
        </Link>
        <Link href="/dashboards" className="underline-offset-4 hover:underline">
          Pages
        </Link>
        <Link href="/requests" className="underline-offset-4 hover:underline">
          Requests
        </Link>
        <Link href="/policies" className="underline-offset-4 hover:underline">
          Policies
        </Link>
        <Link href="/settings" className="underline-offset-4 hover:underline">
          Settings
        </Link>
        <Link href="/admin" className="underline-offset-4 hover:underline">
          Admin
        </Link>
      </nav>
    </header>
  );
}
