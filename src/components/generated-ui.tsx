"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { Spec } from "@json-render/core";
import {
  createStateStore,
  defineRegistry,
  JSONUIProvider,
  Renderer,
  useBoundProp,
  useStateValue,
} from "@json-render/react";
import { catalog } from "@/lib/catalog";
import { RequestInputSchema } from "@/lib/requests/schema";
import {
  Alert as AlertPrimitive,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button as ButtonPrimitive } from "@/components/ui/button";
import {
  Card as CardPrimitive,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input as InputPrimitive } from "@/components/ui/input";
import { Textarea as TextareaPrimitive } from "@/components/ui/textarea";
import {
  Progress as ProgressPrimitive,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import {
  Tabs as TabsPrimitive,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

const toneClass = {
  neutral: "bg-muted text-foreground",
  success:
    "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  warning: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  danger: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

function DataTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: string[][];
}) {
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState(0);
  const [descending, setDescending] = useState(false);
  const shown = rows
    .filter((row) =>
      row.some((cell) => cell.toLowerCase().includes(filter.toLowerCase())),
    )
    .sort(
      (a, b) =>
        (descending ? -1 : 1) *
        (a[sort] ?? "").localeCompare(b[sort] ?? "", undefined, {
          numeric: true,
        }),
    );
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <InputPrimitive
          aria-label={`Filter ${title}`}
          placeholder="Filter rows…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="max-w-48"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              {columns.map((column, index) => (
                <th key={column} scope="col" className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDescending(sort === index && !descending);
                      setSort(index);
                    }}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {column}
                    {sort === index ? (descending ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => (
              <tr
                key={`${row.join("|")}-${index}`}
                className="border-b last:border-0"
              >
                {columns.map((_, cell) => (
                  <td key={cell} className="p-2">
                    {row[cell] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && (
          <p className="p-3 text-sm text-muted-foreground">No matching rows.</p>
        )}
      </div>
    </section>
  );
}

function BarChartView({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const max = Math.max(1, ...points.map((point) => point.value));
  return (
    <section className="rounded-xl border bg-card p-4" aria-label={title}>
      <h3 className="mb-4 font-semibold">{title}</h3>
      <div className="space-y-3">
        {points.map((point) => (
          <button
            type="button"
            key={point.label}
            onClick={() =>
              setSelected(point.label === selected ? null : point.label)
            }
            className="grid w-full grid-cols-[7rem_1fr_2rem] items-center gap-3 text-left text-sm"
            aria-pressed={selected === point.label}
          >
            <span className="truncate capitalize">{point.label}</span>
            <span className="h-5 rounded bg-muted">
              <span
                className="block h-full rounded bg-primary"
                style={{ width: `${(point.value / max) * 100}%` }}
              />
            </span>
            <span className="text-right tabular-nums">{point.value}</span>
          </button>
        ))}
      </div>
      {selected && (
        <p className="mt-3 text-sm text-muted-foreground">
          {selected}: {points.find((p) => p.label === selected)?.value} requests
        </p>
      )}
    </section>
  );
}

function LineChartView({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...points.map((point) => point.value));
  const coordinates = points
    .map(
      (point, index) =>
        `${(index / Math.max(1, points.length - 1)) * 280 + 10},${110 - (point.value / max) * 90}`,
    )
    .join(" ");
  return (
    <section className="rounded-xl border bg-card p-4" aria-label={title}>
      <h3 className="mb-4 font-semibold">{title}</h3>
      <svg
        viewBox="0 0 300 120"
        role="img"
        aria-label={points.map((p) => `${p.label}: ${p.value}`).join(", ")}
        className="w-full"
      >
        <polyline
          points={coordinates}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-primary"
        />
        {points.map((point, index) => (
          <circle
            key={point.label}
            cx={(index / Math.max(1, points.length - 1)) * 280 + 10}
            cy={110 - (point.value / max) * 90}
            r="4"
            fill="currentColor"
            className="text-primary"
          />
        ))}
      </svg>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        {points.map((p) => (
          <span key={p.label}>
            {p.label}: {p.value}
          </span>
        ))}
      </div>
    </section>
  );
}

function PieChartView({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const colors = [
    "#2563eb",
    "#0d9488",
    "#f59e0b",
    "#a855f7",
    "#ef4444",
    "#64748b",
  ];
  let cursor = 0;
  const stops = points
    .map((point, index) => {
      const start = cursor;
      cursor += total ? (point.value / total) * 100 : 0;
      return `${colors[index % colors.length]} ${start}% ${cursor}%`;
    })
    .join(", ");
  return (
    <section className="rounded-xl border bg-card p-4" aria-label={title}>
      <h3 className="mb-4 font-semibold">{title}</h3>
      <div className="flex flex-wrap items-center gap-5">
        <div
          className="size-32 shrink-0 rounded-full bg-muted"
          role="img"
          aria-label={points.map((p) => `${p.label}: ${p.value}`).join(", ")}
          style={total ? { background: `conic-gradient(${stops})` } : undefined}
        />
        <div className="space-y-1">
          {points.map((point, index) => (
            <button
              type="button"
              key={point.label}
              onClick={() =>
                setSelected(point.label === selected ? null : point.label)
              }
              aria-pressed={selected === point.label}
              className="flex items-center gap-2 rounded p-1 text-sm hover:bg-muted"
            >
              <span
                className="size-3 rounded-sm"
                style={{ backgroundColor: colors[index % colors.length] }}
              />
              <span className="capitalize">{point.label}</span>
              <strong>{point.value}</strong>
            </button>
          ))}
        </div>
      </div>
      {selected && (
        <p className="mt-3 text-sm text-muted-foreground">
          {selected}: {points.find((p) => p.label === selected)?.value} of{" "}
          {total}
        </p>
      )}
    </section>
  );
}

function FormResult() {
  const result = useStateValue("/result");
  return typeof result === "string" && result ? (
    <p role="status" className="rounded-md bg-muted p-3 text-sm">
      {result}
    </p>
  ) : null;
}

export const { registry, handlers } = defineRegistry(catalog, {
  components: {
    Page: ({ props, children }) => (
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl font-semibold">{props.title}</h2>
          {props.description && (
            <p className="text-muted-foreground">{props.description}</p>
          )}
        </div>
        {children}
      </div>
    ),
    Stack: ({ props, children }) => (
      <div
        className={
          props.direction === "horizontal"
            ? "flex flex-wrap gap-4"
            : "space-y-4"
        }
      >
        {children}
      </div>
    ),
    Grid: ({ props, children }) => (
      <div
        className={`grid gap-4 ${props.columns === 2 ? "md:grid-cols-2" : props.columns === 3 ? "md:grid-cols-3" : "md:grid-cols-4"}`}
      >
        {children}
      </div>
    ),
    Card: ({ props, children }) => (
      <CardPrimitive>
        <CardHeader>
          <CardTitle>{props.title}</CardTitle>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </CardPrimitive>
    ),
    Heading: ({ props }) =>
      props.level === 2 ? (
        <h2 className="text-xl font-semibold">{props.text}</h2>
      ) : (
        <h3 className="text-lg font-semibold">{props.text}</h3>
      ),
    Text: ({ props }) => (
      <p className="text-sm text-muted-foreground">{props.text}</p>
    ),
    Metric: ({ props }) => (
      <div className="rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">{props.label}</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums">
          {props.value}
        </p>
      </div>
    ),
    Progress: ({ props }) => (
      <ProgressPrimitive value={props.value}>
        <ProgressLabel>{props.label}</ProgressLabel>
        <ProgressValue />
      </ProgressPrimitive>
    ),
    Badge: ({ props }) => (
      <span
        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${toneClass[props.tone]}`}
      >
        {props.text}
      </span>
    ),
    Alert: ({ props }) => (
      <AlertPrimitive
        variant={props.tone === "danger" ? "destructive" : "default"}
        className={toneClass[props.tone]}
      >
        <AlertTitle>{props.title}</AlertTitle>
        <AlertDescription>{props.message}</AlertDescription>
      </AlertPrimitive>
    ),
    Table: ({ props }) => <DataTable {...props} />,
    BarChart: ({ props }) => <BarChartView {...props} />,
    LineChart: ({ props }) => <LineChartView {...props} />,
    PieChart: ({ props }) => <PieChartView {...props} />,
    Timeline: ({ props }) => (
      <section className="rounded-xl border bg-card p-4">
        <h3 className="mb-4 font-semibold">{props.title}</h3>
        <ol className="border-l pl-5">
          {props.items.map((item, index) => (
            <li
              key={`${item.label}-${index}`}
              className="relative pb-4 last:pb-0"
            >
              <span className="absolute -left-[25px] top-1 size-2 rounded-full bg-primary" />
              <time className="text-xs text-muted-foreground">{item.date}</time>
              <p className="font-medium">{item.label}</p>
              <p className="text-sm text-muted-foreground">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    ),
    Tabs: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value);
      return (
        <TabsPrimitive value={value} onValueChange={(next) => setValue(next)}>
          <TabsList>
            {props.labels.map((label) => (
              <TabsTrigger key={label} value={label}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </TabsPrimitive>
      );
    },
    Form: ({ props, children }) => (
      <section className="max-w-xl space-y-4 rounded-xl border bg-card p-5">
        <h3 className="text-lg font-semibold">{props.title}</h3>
        <p className="text-sm text-muted-foreground">{props.description}</p>
        {children}
        <FormResult />
      </section>
    ),
    Input: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value);
      return (
        <label className="block space-y-1 text-sm font-medium">
          {props.label}
          <InputPrimitive
            required={props.required}
            placeholder={props.placeholder}
            value={value ?? ""}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      );
    },
    Textarea: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value);
      return (
        <label className="block space-y-1 text-sm font-medium">
          {props.label}
          <TextareaPrimitive
            placeholder={props.placeholder}
            value={value ?? ""}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      );
    },
    Select: ({ props, bindings }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value);
      return (
        <label className="block space-y-1 text-sm font-medium">
          {props.label}
          <select
            className="h-9 w-full rounded-lg border bg-background px-2"
            value={value ?? ""}
            onChange={(event) => setValue(event.target.value)}
          >
            {props.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      );
    },
    Checkbox: ({ props, bindings }) => {
      const [checked, setChecked] = useBoundProp(
        props.checked,
        bindings?.checked,
      );
      return (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(checked)}
            onChange={(event) => setChecked(event.target.checked)}
          />
          {props.label}
        </label>
      );
    },
    Button: ({ props, emit }) => (
      <ButtonPrimitive
        type="button"
        variant={props.variant === "secondary" ? "secondary" : "default"}
        onClick={() => emit("press")}
      >
        {props.label}
      </ButtonPrimitive>
    ),
    Gallery: ({ props }) => (
      <section>
        <h3 className="mb-3 font-semibold">{props.title}</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {props.images
            .filter((item) => /^\/[^/]/.test(item.src))
            .map((item) => (
              <Image
                key={item.src}
                src={item.src}
                alt={item.alt}
                width={320}
                height={200}
                className="aspect-video rounded-lg object-cover"
              />
            ))}
        </div>
      </section>
    ),
  },
  actions: {
    submit_request: async (_params, setState, state) => {
      const form = state.form;
      const values =
        form && typeof form === "object"
          ? (form as Record<string, unknown>)
          : null;
      if (
        values?.urgent &&
        (typeof values.urgencyReason !== "string" ||
          !values.urgencyReason.trim())
      ) {
        setState((prev) => ({
          ...prev,
          result: "Give a reason for an urgent request.",
        }));
        return;
      }
      const parsed = RequestInputSchema.safeParse(
        values
          ? {
              ...values,
              details: values.urgent
                ? `${String(values.details ?? "")}\nUrgency: ${String(values.urgencyReason).trim()}`.trim()
                : values.details,
              priority: values.urgent ? "urgent" : values.priority,
            }
          : form,
      );
      if (!parsed.success) {
        setState((prev) => ({
          ...prev,
          result: parsed.error.issues.map((issue) => issue.message).join("; "),
        }));
        return;
      }
      try {
        const response = await fetch("/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        if (!response.ok) throw new Error("Request could not be saved.");
        setState((prev) => ({
          ...prev,
          result: "Request filed. You can find it on the Requests page.",
          form: {
            title: "",
            details: "",
            team: "support",
            priority: "medium",
            urgent: false,
            urgencyReason: "",
          },
        }));
      } catch {
        setState((prev) => ({
          ...prev,
          result: "Request could not be saved. Please try again.",
        }));
      }
    },
  },
});

export function GeneratedUI({ spec }: { spec: Spec }) {
  const [store] = useState(() => createStateStore(spec.state ?? {}));
  useEffect(() => {
    // State may arrive after components during a stream. Preserve in-progress form edits.
    if (spec.state)
      for (const [key, value] of Object.entries(spec.state)) {
        if (store.get(`/${key}`) === undefined) store.set(`/${key}`, value);
      }
  }, [spec.state, store]);
  return (
    <JSONUIProvider
      registry={registry}
      store={store}
      handlers={handlers(
        () => (updater) => {
          const next = updater(store.getSnapshot());
          for (const [key, value] of Object.entries(next))
            store.set(`/${key}`, value);
        },
        () => store.getSnapshot(),
      )}
    >
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>
  );
}
