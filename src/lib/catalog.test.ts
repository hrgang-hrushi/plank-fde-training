import { describe, expect, test } from "vitest";
import { catalog } from "./catalog";

describe("generated UI catalog", () => {
  test("constrains pages to at least 22 documented components and a request action", () => {
    expect(catalog.componentNames.length).toBeGreaterThanOrEqual(22);
    const instructions = catalog.prompt();
    for (const name of [
      "Page",
      "BarChart",
      "PieChart",
      "Table",
      "Form",
      "Button",
      "submit_request",
    ]) {
      expect(instructions).toContain(name);
    }
  });
});
