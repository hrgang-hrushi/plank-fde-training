import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b pb-4">
      <Link href="/" className="text-lg font-semibold">
        WorkBot
      </Link>
      <nav className="flex items-center gap-4 text-sm">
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
        <Link href="/admin" className="underline-offset-4 hover:underline">
          Admin
        </Link>
      </nav>
    </header>
  );
}
