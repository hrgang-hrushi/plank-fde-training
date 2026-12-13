import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  PriorityBadge,
  StatusBadge,
  TeamBadge,
} from "@/components/request-badges";

describe("request badges", () => {
  test("PriorityBadge shows the priority as a readable label", () => {
    expect(renderToStaticMarkup(<PriorityBadge priority="urgent" />)).toContain(
      "Urgent",
    );
  });

  test("TeamBadge shows the team as a readable label", () => {
    expect(renderToStaticMarkup(<TeamBadge team="engineering" />)).toContain(
      "Engineering",
    );
  });

  test("StatusBadge shows in_progress as In progress", () => {
    expect(
      renderToStaticMarkup(<StatusBadge status="in_progress" />),
    ).toContain("In progress");
  });

  test("TeamBadge shows the team as a readable label", () => {
    expect(renderToStaticMarkup(<TeamBadge team="people" />)).toContain(
      "People",
    );
  });
});
