import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b pb-4">
      <Link href="/" className="text-lg font-semibold">
        WorkBot
      </Link>
      <Link
        href="/settings"
        className="text-sm underline-offset-4 hover:underline"
      >
        Settings
      </Link>
    </header>
  );
}
