import { test, expect } from "vitest";
import { saveRecording, listRecordings } from "./recordings";
import { askRecording } from "./timeline";
import { createRequest } from "./requests/store";
test("stores a merged timeline and answers from the original frames", async () => {
  const r = await createRequest({
    title: "Demo recording",
    team: "operations",
  });
  if (!r.ok) throw Error();
  const id = r.request.id;
  const clip = {
    name: "demo.mp4",
    seconds: 5,
    scenes: ["Open", "Open", "Packed"].map((text, i) => ({ text, at: i * 2 })),
  };
  await saveRecording(id, clip);
  const [row] = await listRecordings(id);
  expect(row.summary).toContain("0:00–0:04 Open");
  expect(askRecording(row.scenes, "When packed?")).toBe("0:04 Packed");
  await expect(saveRecording(id, { ...clip, seconds: 3 })).rejects.toThrow();
});
