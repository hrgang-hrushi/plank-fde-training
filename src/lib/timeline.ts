import type { Scene } from "./video";
function timestamp(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function summarize(
  scenes: readonly Scene[],
  end: number,
  every = 2,
): string {
  const spans: { from: number; to: number; text: string }[] = [];
  for (const [i, scene] of scenes.entries()) {
    const last = spans.at(-1);
    const to = scenes[i + 1]?.at ?? Math.min(end, scene.at + every);
    if (last?.text === scene.text) last.to = to;
    else spans.push({ from: scene.at, to, text: scene.text });
  }
  return spans
    .map(
      ({ from, to, text }) =>
        `${timestamp(from)}–${timestamp(to)} ${text || "No readable on-screen text"}`,
    )
    .join("\n");
}

export function askRecording(
  scenes: readonly Scene[],
  question: string,
): string {
  const terms = new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g));
  const hits = scenes.filter((scene) =>
    (scene.text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).some((word) =>
      terms.has(word),
    ),
  );
  return hits.length
    ? hits.map((scene) => `${timestamp(scene.at)} ${scene.text}`).join("\n")
    : "No matching on-screen text was found.";
}
