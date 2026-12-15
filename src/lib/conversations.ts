import type { UIMessage } from "ai";

export type Conversation = {
  id: string;
  title: string;
  messages: UIMessage[];
  updatedAt: number;
};
const KEY = "workbot-conversations-v1";
const listeners = new Set<() => void>();
const EMPTY_CONVERSATIONS: Conversation[] = [];
let snapshot: Conversation[] = EMPTY_CONVERSATIONS;
let loaded = false;

function load(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    snapshot = Array.isArray(data)
      ? data.filter(
          (item) =>
            typeof item?.id === "string" && Array.isArray(item.messages),
        )
      : [];
  } catch {
    snapshot = [];
  }
}
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function getConversations(): Conversation[] {
  load();
  return snapshot;
}
export function getServerConversations(): Conversation[] {
  return EMPTY_CONVERSATIONS;
}
function save(conversations: Conversation[]): void {
  snapshot = conversations;
  if (typeof window !== "undefined")
    localStorage.setItem(KEY, JSON.stringify(snapshot));
  listeners.forEach((listener) => listener());
}
export function upsertConversation(id: string, messages: UIMessage[]): void {
  const old = getConversations().find((item) => item.id === id);
  const first = messages
    .find((message) => message.role === "user")
    ?.parts.find((part) => part.type === "text");
  const title =
    old?.title ??
    (first && first.type === "text" ? first.text.slice(0, 60) : "New chat");
  save(
    [
      { id, title, messages, updatedAt: Date.now() },
      ...snapshot.filter((item) => item.id !== id),
    ].slice(0, 50),
  );
}
export function deleteConversation(id: string): void {
  save(getConversations().filter((item) => item.id !== id));
}
