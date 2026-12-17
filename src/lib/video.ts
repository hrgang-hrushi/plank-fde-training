import { execFile, spawn } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile);
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export type Frame = { at: number; png: Buffer };
export type Scene = { at: number; text: string };

export async function duration(file: string): Promise<number> {
  const { stdout } = await execute(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      resolve(file),
    ],
    { timeout: 10_000 },
  );
  const seconds = Number(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0)
    throw new Error("Recording duration is unavailable.");
  return seconds;
}

export async function extractFrames(
  file: string,
  { every = 2, limit = 30 }: { every?: number; limit?: number } = {},
): Promise<Frame[]> {
  if (
    !Number.isFinite(every) ||
    every < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 90
  )
    throw new Error(
      "Use an interval of at least one second and a frame limit from 1 to 90.",
    );
  const input = resolve(file);
  const { stdout } = await execute(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-protocol_whitelist",
      "file,pipe",
      "-i",
      input,
      "-vf",
      `fps=1/${every},scale=w='min(1024,iw)':h=-2`,
      "-frames:v",
      String(limit),
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 64 * 1024 * 1024, timeout: 60_000 },
  );
  const frames: Frame[] = [];
  let offset = 0;
  while (offset < stdout.length) {
    if (!stdout.subarray(offset, offset + 8).equals(signature))
      throw new Error("Invalid frame data.");
    let end = offset + 8;
    for (;;) {
      if (end + 12 > stdout.length) throw new Error("Incomplete frame data.");
      const bytes = stdout.readUInt32BE(end);
      const type = stdout.toString("ascii", end + 4, end + 8);
      end += bytes + 12;
      if (end > stdout.length) throw new Error("Incomplete frame data.");
      if (type === "IEND") break;
    }
    frames.push({
      at: frames.length * every,
      png: stdout.subarray(offset, end),
    });
    offset = end;
  }
  return frames;
}

function readFrame(png: Buffer): Promise<string> {
  return new Promise((resolveText, reject) => {
    const child = spawn("tesseract", ["stdin", "stdout", "--psm", "11"], {
      timeout: 12_000,
    });
    let text = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (value) => {
      text += value;
    });
    child.stderr.resume();
    child.stdin.on("error", () => {});
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) reject(new Error("Local frame OCR failed."));
      else resolveText(text.replace(/\s+/g, " ").trim());
    });
    child.stdin.end(png);
  });
}

export async function describeFrames(
  frames: readonly Frame[],
): Promise<Scene[]> {
  const scenes: Scene[] = [];
  for (const frame of frames)
    scenes.push({ at: frame.at, text: await readFrame(frame.png) });
  return scenes;
}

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
