"use client";

import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { initialVoice, next } from "@/lib/voice-model";

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<RecognitionResult>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  abort(): void;
};

export function VoiceLine() {
  const [voice, dispatch] = useReducer(next, initialVoice);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const ears = useRef<Recognition | null>(null);

  function stopMicrophone() {
    if (!ears.current) return;
    ears.current.onend = null;
    ears.current.abort();
    ears.current = null;
  }

  function startMicrophone() {
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Recognizer =
      browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognizer) {
      setError("Speech recognition is unavailable. You can type below.");
      return;
    }
    const recognition = new Recognizer();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = ({ resultIndex, results }) => {
      const result = results[resultIndex];
      if (result)
        dispatch({
          type: "heard",
          text: result[0].transcript,
          final: result.isFinal,
        });
    };
    recognition.onend = () => {
      if (ears.current === recognition) {
        try {
          recognition.start();
        } catch {
          setError("Microphone stopped. You can type below.");
          stopMicrophone();
        }
      }
    };
    recognition.onerror = () => {
      setError("Microphone unavailable. You can type below.");
      stopMicrophone();
    };
    ears.current = recognition;
    try {
      recognition.start();
    } catch {
      setError("Microphone could not start. You can type below.");
      stopMicrophone();
    }
  }

  useEffect(
    () => () => {
      const recognition = ears.current;
      if (recognition) {
        recognition.onend = null;
        recognition.abort();
      }
    },
    [],
  );

  useEffect(() => {
    if (voice.phase !== "thinking") return;
    const controller = new AbortController();
    void fetch("/api/voice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ turns: voice.turns }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Voice request failed");
        return response.json() as Promise<{ say: string; requestId?: string }>;
      })
      .then(({ say, requestId }) =>
        dispatch({ type: "reply", text: say, requestId }),
      )
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("WorkBot could not process that message. Try again.");
        dispatch({ type: "failed" });
      });
    return () => controller.abort();
  }, [voice.phase, voice.turns]);

  useEffect(() => {
    if (voice.phase !== "speaking") return;
    const synth = window.speechSynthesis;
    if (!synth) {
      dispatch({ type: "spoken" });
      return;
    }
    const utterance = new SpeechSynthesisUtterance(
      voice.turns.at(-1)?.text ?? "",
    );
    const finished = () => dispatch({ type: "spoken" });
    utterance.onend = finished;
    utterance.onerror = finished;
    const timer = setTimeout(finished, 12_000);
    synth.speak(utterance);
    return () => {
      clearTimeout(timer);
      utterance.onend = null;
      utterance.onerror = null;
      synth.cancel();
    };
  }, [voice.phase, voice.turns]);

  useEffect(() => {
    if (voice.phase === "filed") {
      const recognition = ears.current;
      if (recognition) {
        recognition.onend = null;
        recognition.abort();
        ears.current = null;
      }
    }
  }, [voice.phase]);

  return (
    <section
      className="max-w-xl space-y-4 rounded-xl border p-4"
      aria-label="Support voice line"
    >
      <p role="status" className="capitalize">
        {voice.phase}
      </p>
      <div className="flex flex-wrap gap-2">
        {voice.phase === "idle" || voice.phase === "filed" ? (
          <button
            className="rounded border px-3 py-2"
            onClick={() => {
              setError("");
              dispatch({ type: "start" });
            }}
          >
            Start intake
          </button>
        ) : (
          <>
            <button
              className="rounded border px-3 py-2"
              onClick={() => {
                setError("");
                if (!ears.current) startMicrophone();
              }}
            >
              Enable microphone
            </button>
            <button
              className="rounded border px-3 py-2"
              onClick={() => {
                stopMicrophone();
                dispatch({ type: "stop" });
              }}
            >
              End intake
            </button>
          </>
        )}
      </div>
      <div role="log" className="space-y-2">
        {voice.turns.map(({ role, text }, index) => (
          <p className="rounded bg-muted p-2" key={index}>
            <strong>{role === "caller" ? "You" : "WorkBot"}</strong> {text}
          </p>
        ))}
        {voice.interim && <p className="italic">{voice.interim}</p>}
      </div>
      {error && <p role="alert">{error}</p>}
      {voice.requestId && (
        <Link className="underline" href={`/requests/${voice.requestId}`}>
          Open the filed request
        </Link>
      )}
      {(voice.phase === "listening" || voice.phase === "speaking") &&
        !voice.requestId && (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim()) {
                dispatch({ type: "heard", text: draft, final: true });
                setDraft("");
                setError("");
              }
            }}
          >
            <input
              className="min-w-0 flex-1 rounded border p-2"
              aria-label="Type your reply"
              maxLength={2000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              className="rounded border px-3"
              type="submit"
              disabled={!draft.trim()}
            >
              Send
            </button>
          </form>
        )}
    </section>
  );
}
