import { parseArgs } from "node:util";
import {
  askRecording,
  describeFrames,
  duration,
  extractFrames,
  summarize,
} from "@/lib/video";

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      every: { type: "string", default: "2" },
      ask: { type: "string" },
    },
  });
  const [file] = positionals;
  if (!file)
    throw new Error(
      'Usage: pnpm video <file> [--every n] [--ask "<question>"]',
    );
  const every = Number(values.every);
  const seconds = await duration(file);
  const frames = await extractFrames(file, { every });
  const scenes = await describeFrames(frames);
  console.log(`Read ${frames.length} frames.`);
  console.log(summarize(scenes, seconds, every));
  if (values.ask) console.log(askRecording(scenes, values.ask));
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
