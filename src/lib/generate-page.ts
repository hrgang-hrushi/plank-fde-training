import { diffToPatches, type Spec, type UIElement } from "@json-render/core";
import type { requestSummary } from "@/lib/requests";
import { TEAMS, PRIORITIES } from "@/lib/requests/schema";

type Summary = Awaited<ReturnType<typeof requestSummary>>;
type Scenario = "operations" | "intake" | "explore" | "sales";

function element(
  type: string,
  props: Record<string, unknown>,
  children: string[] = [],
  extra: Record<string, unknown> = {},
): UIElement {
  return { type, props, children, ...extra } as UIElement;
}

function builder(scenario: Scenario, title: string, description: string) {
  const elements: Spec["elements"] = {
    page: element("Page", { title, description }, []),
  };
  const add = (
    id: string,
    type: string,
    props: Record<string, unknown>,
    parent = "page",
    extra: Record<string, unknown> = {},
  ) => {
    elements[id] = element(type, props, [], extra);
    elements[parent].children ??= [];
    elements[parent].children!.push(id);
  };
  return { spec: { root: "page", elements, state: { scenario } } as Spec, add };
}

function elementsVisibility(
  spec: Spec,
  id: string,
  condition: UIElement["visible"],
) {
  spec.elements[id].visible = condition;
}

function chartPoints(counts: Record<string, number>) {
  return Object.entries(counts).map(([label, value]) => ({
    label: label.replaceAll("_", " "),
    value,
  }));
}

function requestRows(summary: Summary) {
  return summary.latest.map((request) => [
    request.title,
    request.team,
    request.priority,
    request.status.replaceAll("_", " "),
    request.createdAt.slice(0, 10),
  ]);
}

function operations(summary: Summary, chart: "bar" | "pie"): Spec {
  const { spec, add } = builder(
    "operations",
    "Operations dashboard",
    "Live counts from WorkBot requests",
  );
  spec.state = { scenario: "operations", view: "Charts" };
  add("metrics", "Grid", { columns: 4 });
  add(
    "total",
    "Metric",
    { label: "All requests", value: String(summary.total) },
    "metrics",
  );
  add(
    "open",
    "Metric",
    { label: "Open", value: String(summary.byStatus.open) },
    "metrics",
  );
  add(
    "active",
    "Metric",
    { label: "In progress", value: String(summary.byStatus.in_progress) },
    "metrics",
  );
  add(
    "done",
    "Metric",
    { label: "Done", value: String(summary.byStatus.done) },
    "metrics",
  );
  add("view-tabs", "Tabs", {
    labels: ["Charts", "Requests"],
    value: { $bindState: "/view" },
  });
  add("charts", "Grid", { columns: 2 });
  elementsVisibility(spec, "charts", { $state: "/view", eq: "Charts" });
  const points = chartPoints(summary.byTeam);
  add(
    "team-chart",
    chart === "pie" ? "PieChart" : "BarChart",
    { title: "Requests by team", points },
    "charts",
  );
  add(
    "status-chart",
    "PieChart",
    { title: "Requests by status", points: chartPoints(summary.byStatus) },
    "charts",
  );
  add("table", "Table", {
    title: "Latest requests",
    columns: ["Title", "Team", "Priority", "Status", "Created"],
    rows: requestRows(summary),
  });
  elementsVisibility(spec, "table", { $state: "/view", eq: "Requests" });
  return spec;
}

function intake(): Spec {
  const { spec, add } = builder(
    "intake",
    "File a request",
    "A live form that creates a WorkBot request",
  );
  spec.state = {
    scenario: "intake",
    form: {
      title: "",
      details: "",
      team: "support",
      priority: "medium",
      urgent: false,
      urgencyReason: "",
    },
    result: "",
  };
  add("form", "Form", {
    title: "New work request",
    description: "Tell the team what needs to be done.",
  });
  add(
    "title",
    "Input",
    {
      label: "Title",
      placeholder: "What needs doing?",
      value: { $bindState: "/form/title" },
      required: true,
    },
    "form",
  );
  add(
    "details",
    "Textarea",
    {
      label: "Details",
      placeholder: "Add context",
      value: { $bindState: "/form/details" },
    },
    "form",
  );
  add(
    "team",
    "Select",
    { label: "Team", value: { $bindState: "/form/team" }, options: [...TEAMS] },
    "form",
  );
  add(
    "priority",
    "Select",
    {
      label: "Priority",
      value: { $bindState: "/form/priority" },
      options: [...PRIORITIES],
    },
    "form",
  );
  add(
    "urgent",
    "Checkbox",
    { label: "Mark as urgent", checked: { $bindState: "/form/urgent" } },
    "form",
  );
  add(
    "urgency-reason",
    "Input",
    {
      label: "Reason for urgency",
      placeholder: "Why is this urgent?",
      value: { $bindState: "/form/urgencyReason" },
      required: true,
    },
    "form",
    { visible: { $state: "/form/urgent", eq: true } },
  );
  add(
    "submit",
    "Button",
    { label: "File request", variant: "primary" },
    "form",
    { on: { press: { action: "submit_request" } } },
  );
  return spec;
}

function explore(
  summary: Summary,
  prompt: string,
  chart: "bar" | "pie" | "line",
): Spec {
  const { spec, add } = builder(
    "explore",
    "Explore requests",
    "Ask a question about the live request data",
  );
  const by = /priority/i.test(prompt)
    ? "priority"
    : /status/i.test(prompt)
      ? "status"
      : "team";
  const counts =
    by === "priority"
      ? summary.byPriority
      : by === "status"
        ? summary.byStatus
        : summary.byTeam;
  const daily = new Map<string, number>();
  for (const request of summary.latest) {
    const day = request.createdAt.slice(0, 10);
    daily.set(day, (daily.get(day) ?? 0) + 1);
  }
  const points =
    chart === "line"
      ? [...daily.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([label, value]) => ({ label, value }))
      : chartPoints(counts);
  add("total", "Metric", { label: "Requests", value: String(summary.total) });
  add(
    "chart",
    chart === "pie" ? "PieChart" : chart === "line" ? "LineChart" : "BarChart",
    {
      title: chart === "line" ? "Last 10 requests by day" : `Requests by ${by}`,
      points,
    },
  );
  add("timeline", "Timeline", {
    title: "Recent activity",
    items: summary.latest.map((r) => ({
      label: r.title,
      date: r.createdAt.slice(0, 10),
      detail: `${r.team} · ${r.status.replaceAll("_", " ")}`,
    })),
  });
  return spec;
}

function sales(): Spec {
  const { spec, add } = builder(
    "sales",
    "Sales dashboard",
    "Sales data is not connected to WorkBot",
  );
  add("notice", "Alert", {
    title: "No sales data available",
    message:
      "Connect a sales source before revenue, products, or KPIs can be shown. WorkBot will not invent figures.",
    tone: "warning",
  });
  return spec;
}

/** A no-cost, constrained prompt interpreter over live request data. */
export function generatePage(
  prompt: string,
  summary: Summary,
  previous?: Spec,
): Spec {
  const priorScenario = previous?.state?.scenario;
  const isStyleEdit =
    Boolean(previous?.root) &&
    /\b(make|change|switch|turn)\b/i.test(prompt) &&
    /\b(chart|pie|bar|line)\b/i.test(prompt);
  const scenario: Scenario =
    isStyleEdit &&
    (priorScenario === "operations" || priorScenario === "explore")
      ? priorScenario
      : /sales|revenue|product/i.test(prompt)
        ? "sales"
        : /form|intake|file|submit|onboard/i.test(prompt)
          ? "intake"
          : /explore|timeline|trend|question/i.test(prompt)
            ? "explore"
            : /dashboard|operations|requests|chart|table/i.test(prompt)
              ? "operations"
              : priorScenario === "intake" ||
                  priorScenario === "explore" ||
                  priorScenario === "sales"
                ? priorScenario
                : "operations";
  const previousChart =
    previous?.elements["team-chart"]?.type ?? previous?.elements.chart?.type;
  const chart = /\b(pie|donut)\b/i.test(prompt)
    ? "pie"
    : /\b(line|trend)\b/i.test(prompt)
      ? "line"
      : previousChart === "PieChart"
        ? "pie"
        : previousChart === "LineChart"
          ? "line"
          : "bar";
  const spec =
    scenario === "intake"
      ? intake()
      : scenario === "explore"
        ? explore(summary, prompt, chart)
        : scenario === "sales"
          ? sales()
          : operations(summary, chart === "pie" ? "pie" : "bar");
  if (scenario === "intake" && previous?.state?.scenario === "intake") {
    spec.state = {
      ...spec.state,
      form: previous.state.form,
      result: previous.state.result,
    };
  }
  if (scenario === "operations" && previous?.state?.scenario === "operations") {
    spec.state = {
      ...spec.state,
      view: previous.state.view === "Requests" ? "Requests" : "Charts",
    };
  }
  return spec;
}

/** JSON Patch lines consumed by useUIStream; the first new-page patch sets /root. */
export function pagePatches(spec: Spec, previous?: Spec) {
  if (previous?.root)
    return diffToPatches(
      previous as unknown as Record<string, unknown>,
      spec as unknown as Record<string, unknown>,
    );
  const parents = new Map<string, string>();
  for (const [parent, node] of Object.entries(spec.elements)) {
    for (const child of node.children ?? []) parents.set(child, parent);
  }
  const patches: { op: "add" | "replace"; path: string; value: unknown }[] = [
    { op: "add" as const, path: "/root", value: spec.root },
    { op: "add" as const, path: "/state", value: spec.state },
  ];
  const visibleChildren = new Map<string, string[]>();
  for (const [id, value] of Object.entries(spec.elements)) {
    patches.push({
      op: "add",
      path: `/elements/${id}`,
      value: { ...value, children: [] },
    });
    const parent = parents.get(id);
    if (parent) {
      const children = [...(visibleChildren.get(parent) ?? []), id];
      visibleChildren.set(parent, children);
      patches.push({
        op: "replace",
        path: `/elements/${parent}/children`,
        value: children,
      });
    }
  }
  return patches;
}
