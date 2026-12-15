"use client";

import { useRef, useState } from "react";
import type { UIMessage } from "ai";
import { getToolName, isToolUIPart } from "ai";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";

function CodeBlock({
  children,
  ...props
}: React.HTMLAttributes<HTMLPreElement>) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(ref.current?.textContent ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="relative my-3">
      <button
        type="button"
        onClick={copy}
        className="absolute right-2 top-2 rounded bg-slate-700 px-2 py-1 text-xs text-white"
      >
        {copied ? "Copied" : "Copy code"}
      </button>
      <pre
        ref={ref}
        {...props}
        className="overflow-x-auto rounded-lg bg-slate-950 p-4 pr-24 text-sm text-slate-100"
      >
        {children}
      </pre>
    </div>
  );
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="chat-markdown max-w-none break-words text-sm leading-7">
      <ReactMarkdown
        rehypePlugins={[rehypeHighlight]}
        components={{ pre: CodeBlock }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function ToolCall({ part }: { part: UIMessage["parts"][number] }) {
  if (!isToolUIPart(part)) return null;
  const name = getToolName(part);
  const labels: Record<string, string> = {
    calculator: "Calculating",
    web_search: "Searching the web",
    read_url: "Reading page",
    save_note: "Saving note",
  };
  const active =
    part.state === "input-streaming" || part.state === "input-available";
  const failed = part.state === "output-error";
  const result =
    part.state === "output-available"
      ? part.output
      : failed
        ? part.errorText
        : null;
  const searchResults =
    name === "web_search" && Array.isArray(result)
      ? (result as { title: string; url: string; description: string }[])
      : null;
  return (
    <details
      className="my-3 rounded-lg border bg-background p-3 text-sm"
      open={active}
    >
      <summary className="cursor-pointer font-medium">
        <span
          aria-hidden="true"
          className={active ? "mr-2 inline-block animate-pulse" : "mr-2"}
        >
          {active ? "◌" : failed ? "!" : "✓"}
        </span>
        {labels[name] ?? name}
        {active ? "…" : failed ? " failed" : " complete"}
      </summary>
      {searchResults ? (
        <div className="mt-3 grid gap-2">
          {searchResults.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded border p-2 hover:bg-muted"
            >
              <strong className="block">{item.title}</strong>
              <span className="text-xs text-muted-foreground">
                {item.description}
              </span>
            </a>
          ))}
        </div>
      ) : (
        result !== null && (
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">
            {typeof result === "string"
              ? result
              : JSON.stringify(result, null, 2)}
          </pre>
        )
      )}
      <div className="mt-3 text-xs text-muted-foreground">Input</div>
      <pre className="overflow-x-auto whitespace-pre-wrap text-xs">
        {JSON.stringify(part.input, null, 2)}
      </pre>
    </details>
  );
}

export function Message({ message }: { message: UIMessage }) {
  return (
    <article
      className={
        message.role === "user"
          ? "ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
          : "max-w-full py-2"
      }
      aria-label={message.role === "user" ? "You" : "WorkBot"}
    >
      {message.parts.map((part, index) =>
        part.type === "text" ? (
          <Markdown key={index} text={part.text} />
        ) : isToolUIPart(part) ? (
          <ToolCall key={part.toolCallId} part={part} />
        ) : null,
      )}
    </article>
  );
}
