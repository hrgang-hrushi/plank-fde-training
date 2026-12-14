import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { TeamBarChart } from "@/components/team-bar-chart";

const DATA = [
  { team: "operations", count: 0 },
  { team: "finance", count: 4 },
  { team: "support", count: 2 },
] as const;

function barWidths(html: string): string[] {
  return [...html.matchAll(/data-bar="(\w+)" style="width:([\d.]+%)"/g)].map(
    ([, team, width]) => `${team}=${width}`,
  );
}

describe("TeamBarChart", () => {
  test("labels every team with its count, zeros included", () => {
    const html = renderToStaticMarkup(<TeamBarChart data={DATA} />);

    expect(html).toContain("Operations");
    expect(html).toContain("Finance");
    expect(html).toMatch(/>0<\/span>/);
    expect(html).toMatch(/>4<\/span>/);
  });

  test("scales bars to the largest count and draws no bar for zero", () => {
    const html = renderToStaticMarkup(<TeamBarChart data={DATA} />);

    expect(barWidths(html)).toEqual(["finance=100%", "support=50%"]);
  });

  test("names each row for hover and screen readers", () => {
    const html = renderToStaticMarkup(<TeamBarChart data={DATA} />);

    expect(html).toContain('title="Finance: 4 open requests"');
    expect(html).toContain('title="Support: 2 open requests"');
    expect(html).toContain('title="Operations: 0 open requests"');
  });

  test("says one request, not one requests", () => {
    const html = renderToStaticMarkup(
      <TeamBarChart data={[{ team: "people", count: 1 }]} />,
    );

    expect(html).toContain('title="People: 1 open request"');
  });
});
