export type Turn = { role: "caller" | "workbot"; text: string };
type Voice = {
  phase: "idle" | "listening" | "thinking" | "speaking" | "filed";
  turns: Turn[];
  interim: string;
  requestId?: string;
};
type Event =
  | { type: "start" | "stop" | "spoken" | "failed" }
  | { type: "heard"; text: string; final: boolean }
  | { type: "reply"; text: string; requestId?: string };

export const initialVoice: Voice = { phase: "idle", turns: [], interim: "" };
export function next(voice: Voice, event: Event): Voice {
  if (event.type === "stop") return { ...voice, phase: "idle", interim: "" };
  if (event.type === "start") return { ...initialVoice, phase: "listening" };
  if (event.type === "spoken" && voice.phase === "speaking")
    return { ...voice, phase: voice.requestId ? "filed" : "listening" };
  if (event.type === "failed" && voice.phase === "thinking")
    return { ...voice, phase: "listening", turns: voice.turns.slice(0, -1) };
  if (event.type === "reply" && voice.phase === "thinking")
    return {
      ...voice,
      phase: "speaking",
      turns: [...voice.turns, { role: "workbot", text: event.text }],
      requestId: event.requestId,
    };
  if (
    event.type !== "heard" ||
    (voice.phase !== "listening" && voice.phase !== "speaking") ||
    voice.requestId
  )
    return voice;
  const text = event.text.trim();
  if (!text) return voice;
  if (!event.final) return { ...voice, phase: "listening", interim: text };
  return {
    ...voice,
    phase: "thinking",
    interim: "",
    turns: [...voice.turns, { role: "caller", text: text.slice(0, 2000) }],
  };
}
