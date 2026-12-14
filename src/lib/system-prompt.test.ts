import { describe, expect, test } from "vitest";
import { TEAMS } from "@/lib/requests/schema";
import { SYSTEM_PROMPT } from "./system-prompt";

describe("SYSTEM_PROMPT", () => {
  test("stays under 200 words", () => {
    expect(SYSTEM_PROMPT.split(/\s+/).length).toBeLessThan(200);
  });

  test("names every team, so WorkBot can send people to the right one", () => {
    for (const team of TEAMS) expect(SYSTEM_PROMPT).toContain(team);
  });

  test("holds the source and safety rules", () => {
    expect(SYSTEM_PROMPT).toMatch(/name the document/);
    expect(SYSTEM_PROMPT).toMatch(/cannot source/);
    expect(SYSTEM_PROMPT).toMatch(/personal details/);
  });
});
