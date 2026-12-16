"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import { upsertConversation } from "@/lib/conversations";
import { Message } from "./message";

const transport = new DefaultChatTransport({ api: "/api/chat" });

export function Chat({
  id,
  initialMessages = [],
  panel = false,
}: {
  id: string;
  initialMessages?: UIMessage[];
  panel?: boolean;
}) {
  const { messages, sendMessage, status, stop, error } = useChat({
    id,
    messages: initialMessages,
    transport,
  });
  const [input, setInput] = useState("");
  const [follow, setFollow] = useState(true);
  const scroll = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (messages.length && !panel) upsertConversation(id, messages);
  }, [id, messages, panel]);
  useEffect(() => {
    if (follow && scroll.current)
      scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, follow, status]);
  function submit() {
    const text = input.trim();
    if (!text || status === "submitted" || status === "streaming") return;
    setInput("");
    if (textarea.current) textarea.current.style.height = "auto";
    void sendMessage({ text });
  }
  const busy = status === "submitted" || status === "streaming";
  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-background ${panel ? "h-[68vh] min-h-96" : "h-[calc(100vh-11rem)] min-h-[32rem]"}`}
      aria-label="Chat with WorkBot"
    >
      <div
        ref={scroll}
        onScroll={(event) => {
          const node = event.currentTarget;
          setFollow(
            node.scrollHeight - node.scrollTop - node.clientHeight < 80,
          );
        }}
        className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6"
        role="log"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="m-auto flex h-full max-w-md flex-col items-center justify-center text-center">
            <h2 className="text-2xl font-semibold">Ask WorkBot</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Try 1234 * 5678 or ask how much a support agent can refund without
              approval.
            </p>
          </div>
        )}
        {messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
        {status === "submitted" && (
          <p className="animate-pulse text-sm text-muted-foreground">
            WorkBot is thinking…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        )}
      </div>
      <div className="border-t p-3 md:p-4">
        <div className="flex items-end gap-2 rounded-xl border bg-background p-2 focus-within:ring-2 focus-within:ring-ring">
          <textarea
            ref={textarea}
            value={input}
            rows={1}
            aria-label="Message WorkBot"
            placeholder="Message WorkBot…"
            onChange={(event) => {
              setInput(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(event.target.scrollHeight, 180)}px`;
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                submit();
              }
            }}
            className="max-h-44 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none"
          />
          {busy ? (
            <button
              type="button"
              onClick={stop}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!input.trim()}
              className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
            >
              Send
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          No-cost demo: calculations, refund policy, and remembered preferences.
          Review saved facts in Settings.
        </p>
        <p className="mt-1 text-center text-xs text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </section>
  );
}
