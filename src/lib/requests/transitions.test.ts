import { describe, expect, test } from "vitest";
import { canTransition, nextStatuses } from "./transitions";

describe("canTransition", () => {
  test("lets an open request move to any other status", () => {
    expect(canTransition("open", "in_progress")).toBe(true);
    expect(canTransition("open", "done")).toBe(true);
    expect(canTransition("open", "cancelled")).toBe(true);
  });

  test("lets an in-progress request move back to open", () => {
    expect(canTransition("in_progress", "open")).toBe(true);
  });

  test.each(["done", "cancelled"] as const)(
    "does not let a %s request move back to open",
    (from) => {
      expect(canTransition(from, "open")).toBe(false);
    },
  );

  test("lets a closed request move between the other statuses", () => {
    expect(canTransition("done", "in_progress")).toBe(true);
    expect(canTransition("cancelled", "done")).toBe(true);
  });

  test("treats keeping the same status as allowed", () => {
    expect(canTransition("done", "done")).toBe(true);
  });
});

describe("nextStatuses", () => {
  test("lists every other status for an open request", () => {
    expect(nextStatuses("open")).toEqual(["in_progress", "done", "cancelled"]);
  });

  test("leaves out the current status and open for a done request", () => {
    expect(nextStatuses("done")).toEqual(["in_progress", "cancelled"]);
  });

  test("leaves out open for a cancelled request", () => {
    expect(nextStatuses("cancelled")).toEqual(["in_progress", "done"]);
  });
});
