import { io } from "next/cache";
import { Suspense } from "react";
import { Conversations } from "@/components/chat/conversations";
import { SiteHeader } from "@/components/site-header";

export default function ChatPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
      <SiteHeader />
      <main>
        <h1 className="mb-4 text-2xl font-semibold">Chat</h1>
        <Suspense fallback={<p>Loading chat…</p>}>
          <ChatShell />
        </Suspense>
      </main>
    </div>
  );
}
async function ChatShell() {
  await io();
  return <Conversations initialId={crypto.randomUUID()} />;
}
