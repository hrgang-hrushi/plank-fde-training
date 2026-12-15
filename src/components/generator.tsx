"use client";

import { useState, type FormEvent } from "react";
import { useUIStream } from "@json-render/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GeneratedUI } from "@/components/generated-ui";

const examples = [
  {
    label: "Operations dashboard",
    prompt:
      "Show an operations dashboard with live request counts, team chart, status breakdown and latest requests.",
  },
  {
    label: "Request intake form",
    prompt: "Build a request intake form that files a work request.",
  },
  {
    label: "Explore requests",
    prompt:
      "Explore requests by team with a chart and a timeline of recent activity.",
  },
];

export function Generator() {
  const [prompt, setPrompt] = useState("");
  const { spec, isStreaming, error, send, clear } = useUIStream({
    api: "/api/generate",
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || isStreaming) return;
    void send(prompt, spec?.root ? { previousSpec: spec } : undefined);
    setPrompt("");
  };
  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-5">
        <p className="text-sm text-muted-foreground">
          Describe a page. WorkBot composes it from a fixed catalog using live
          request data. This no-cost generator understands request dashboards,
          charts, timelines and intake forms.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {examples.map((example) => (
            <Button
              key={example.label}
              type="button"
              variant="outline"
              disabled={isStreaming}
              onClick={() => {
                clear();
                void send(example.prompt);
              }}
            >
              {example.label}
            </Button>
          ))}
        </div>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label htmlFor="generator-prompt" className="text-sm font-medium">
            {spec?.root ? "Refine the page" : "Describe a page"}
          </label>
          <Textarea
            id="generator-prompt"
            placeholder={
              spec?.root
                ? "Make the team chart a pie chart…"
                : "Show open requests by team…"
            }
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={500}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={!prompt.trim() || isStreaming}>
              {isStreaming
                ? "Building…"
                : spec?.root
                  ? "Update page"
                  : "Generate page"}
            </Button>
            {spec?.root && (
              <Button
                type="button"
                variant="ghost"
                onClick={clear}
                disabled={isStreaming}
              >
                Clear
              </Button>
            )}
          </div>
        </form>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-3 text-sm text-destructive"
        >
          {error.message}
        </p>
      )}
      {isStreaming && (
        <div
          role="status"
          className="animate-pulse rounded-xl border bg-muted p-4 text-sm"
        >
          Building page from live data…
        </div>
      )}
      {spec?.root && spec.elements[spec.root] && (
        <section
          aria-label="Generated page"
          className="rounded-xl border bg-background p-5"
        >
          <GeneratedUI spec={spec} />
        </section>
      )}
    </div>
  );
}
