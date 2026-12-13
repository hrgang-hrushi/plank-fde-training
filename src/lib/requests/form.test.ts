import { describe, expect, test } from "vitest";
import { parseRequestForm } from "./form";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("parseRequestForm", () => {
  test("returns the validated input for a valid form", () => {
    const result = parseRequestForm(
      formData({
        title: " Renew SaaS licences ",
        details: "",
        team: "finance",
        priority: "high",
      }),
    );

    expect(result).toEqual({
      ok: true,
      input: {
        title: "Renew SaaS licences",
        details: "",
        team: "finance",
        priority: "high",
      },
    });
  });

  test("returns an error per invalid field and keeps the values entered", () => {
    const result = parseRequestForm(
      formData({ title: "ab", details: "keep me", team: "", priority: "low" }),
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.state.errors).sort()).toEqual(["team", "title"]);
    expect(result.state.values).toEqual({
      title: "ab",
      details: "keep me",
      team: "",
      priority: "low",
    });
  });

  test("treats missing fields as empty strings", () => {
    const result = parseRequestForm(new FormData());

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state.values.title).toBe("");
    expect(result.state.errors.title?.length).toBeGreaterThan(0);
  });
});
