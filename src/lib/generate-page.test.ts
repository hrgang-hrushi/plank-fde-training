import { describe, expect, test } from "vitest";
import { compileSpecStream } from "@json-render/core";
import { catalog } from "./catalog";
import { generatePage, pagePatches } from "./generate-page";

const summary = {
  total: 1,
  byStatus: { open: 1, in_progress: 0, done: 0, cancelled: 0 },
  byTeam: { operations: 0, finance: 0, support: 1, engineering: 0, people: 0 },
  byPriority: { low: 0, medium: 1, high: 0, urgent: 0 },
  latest: [
    {
      id: "one",
      title: "Fix a printer",
      details: "",
      team: "support" as const,
      priority: "medium" as const,
      status: "open" as const,
      assignee: null,
      createdAt: "2026-12-15T00:00:00.000Z",
    },
  ],
};

describe("no-cost page generation", () => {
  test("builds a catalog-valid dashboard with real request numbers", () => {
    const page = generatePage("Show an operations dashboard", summary);
    expect(catalog.validate(page).success).toBe(true);
    expect(JSON.stringify(page)).toContain("Fix a printer");
    expect(page.elements.total.props.value).toBe("1");
    expect(pagePatches(page)[0]).toEqual({
      op: "add",
      path: "/root",
      value: "page",
    });
    const fromPatches = compileSpecStream(
      pagePatches(page)
        .map((patch) => JSON.stringify(patch))
        .join("\n"),
    );
    expect(fromPatches).toEqual(page);
  });

  test("can refine a chart without losing the request table", () => {
    const original = generatePage("Show requests dashboard", summary);
    const changed = generatePage(
      "Make the team chart a pie chart",
      summary,
      original,
    );
    expect(changed.elements["team-chart"].type).toBe("PieChart");
    expect(changed.elements.table).toEqual(original.elements.table);
    expect(pagePatches(changed, original).length).toBeGreaterThan(0);
  });

  test("does not invent unavailable sales figures", () => {
    const page = generatePage("Show a sales dashboard", summary);
    expect(page.elements.notice.type).toBe("Alert");
    expect(JSON.stringify(page)).toContain("No sales data available");
  });

  test("builds a valid, adaptive request form", () => {
    const page = generatePage("Build a request intake form", summary);
    expect(catalog.validate(page).success).toBe(true);
    expect(page.elements["urgency-reason"].visible).toEqual({
      $state: "/form/urgent",
      eq: true,
    });
  });

  test("uses a category chart for the exploration example", () => {
    const page = generatePage(
      "Explore requests by team with a chart and timeline",
      summary,
    );
    expect(page.elements.chart.type).toBe("BarChart");
    expect(JSON.stringify(page)).toContain("Fix a printer");
  });
});
