"use client";
import { useState } from "react";
import { attachRecording } from "@/app/requests/[id]/actions";
import { askRecording } from "@/lib/timeline";
import type { Scene } from "@/lib/video";
import { Button } from "./ui/button";

function wait(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const controller = new AbortController();
    const done = (error: boolean) => {
      clearTimeout(timer);
      controller.abort();
      if (error) reject(new Error("Video error"));
      else resolve();
    };
    const timer = setTimeout(() => done(true), 15000);
    video.addEventListener(event, () => done(false), {
      signal: controller.signal,
    });
    video.addEventListener("error", () => done(true), {
      signal: controller.signal,
    });
  });
}
async function read(file: File, progress: (s: string) => void) {
  if (file.size > 50 * 1024 * 1024) throw new Error("Too large");
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    const loaded = wait(video, "loadeddata");
    video.src = url;
    await loaded;
    const seconds = video.duration;
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 3600)
      throw new Error("Invalid duration");
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      1024 / Math.max(video.videoWidth, video.videoHeight),
    );
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    const ctx = canvas.getContext("2d")!;
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    const scenes: Scene[] = [];
    try {
      for (
        let at = 0;
        at < seconds;
        at += Math.max(2, Math.ceil(seconds / 30))
      ) {
        progress("Reading frame " + (scenes.length + 1));
        if (at) {
          const ready = wait(video, "seeked");
          video.currentTime = at;
          await ready;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const { data } = await worker.recognize(canvas);
        scenes.push({ at, text: data.text.trim().slice(0, 1500) });
      }
      return { name: file.name, seconds, scenes };
    } finally {
      await worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function RecordingUpload({ id }: { id: string }) {
  const [progress, set] = useState("");
  const [error, fail] = useState(false);
  return (
    <form
      className="space-y-3"
      action={async (form) => {
        fail(false);
        set("Opening…");
        try {
          const file = form.get("clip") as File;
          await attachRecording(id, await read(file, set));
        } catch {
          fail(true);
        } finally {
          set("");
        }
      }}
    >
      <p className="text-sm text-muted-foreground">
        Choose a clip up to 50 MB and one hour. Only the filename and sampled
        text timeline become public on this ticket. Use demo data.
      </p>
      <input
        aria-label="Recording"
        type="file"
        name="clip"
        required
        accept="video/*"
        className="block file:underline"
      />
      <Button disabled={!!progress}>
        {progress || "Attach text timeline"}
      </Button>
      {error && (
        <p role="alert">Could not read or save the clip. Try a smaller MP4.</p>
      )}
    </form>
  );
}
export function RecordingQuestion({ scenes }: { scenes: Scene[] }) {
  const [answer, set] = useState("");
  return (
    <form action={(f) => set(askRecording(scenes, String(f.get("question"))))}>
      <input
        name="question"
        aria-label="Question"
        required
        placeholder="Find words in this clip"
        className="rounded border p-2"
      />{" "}
      <Button variant="outline">Ask</Button>
      <p className="whitespace-pre-wrap" role="status">
        {answer}
      </p>
    </form>
  );
}
