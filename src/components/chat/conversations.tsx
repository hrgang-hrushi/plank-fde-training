"use client";

import { useState, useSyncExternalStore } from "react";
import { Chat } from "./chat";
import {
  deleteConversation,
  getConversations,
  getServerConversations,
  subscribe,
} from "@/lib/conversations";

export function Conversations({ initialId }: { initialId: string }) {
  const conversations = useSyncExternalStore(
    subscribe,
    getConversations,
    getServerConversations,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const id = selected ?? conversations[0]?.id ?? initialId;
  const current = conversations.find((item) => item.id === id);
  function newChat() {
    setSelected(crypto.randomUUID());
  }
  function remove(idToDelete: string) {
    deleteConversation(idToDelete);
    if (id === idToDelete) setSelected(crypto.randomUUID());
  }
  return (
    <div className="grid min-h-0 gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="flex gap-2 md:flex-col" aria-label="Conversations">
        <button
          type="button"
          onClick={newChat}
          className="shrink-0 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
        >
          New chat
        </button>
        <label className="sr-only" htmlFor="chat-select">
          Conversation
        </label>
        <select
          id="chat-select"
          value={id}
          onChange={(event) => setSelected(event.target.value)}
          className="min-w-0 flex-1 rounded-lg border bg-background px-2 text-sm md:hidden"
        >
          <option value={id}>{current?.title ?? "New chat"}</option>
          {conversations
            .filter((item) => item.id !== id)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
        </select>
        <div className="hidden space-y-1 md:block">
          {conversations.map((item) => (
            <div
              key={item.id}
              className={`group flex items-center rounded-lg ${id === item.id ? "bg-muted" : "hover:bg-muted"}`}
            >
              <button
                type="button"
                onClick={() => setSelected(item.id)}
                className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm"
                aria-current={id === item.id ? "true" : undefined}
              >
                {item.title}
              </button>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={`Delete ${item.title}`}
                className="px-2 text-muted-foreground hover:text-destructive"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>
      <Chat key={id} id={id} initialMessages={current?.messages} />
    </div>
  );
}
