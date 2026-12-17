"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";
export function DocumentUpload() {
  const router = useRouter();
  const [message, set] = useState("");
  return (
    <form
      className="space-y-3 rounded border p-4"
      action={async (form) => {
        set("Reading…");
        try {
          const file = form.get("document") as File;
          if (!file.size || file.size > 4000000) throw Error();
          let body: BodyInit = form;
          if (file.type.startsWith("image/")) {
            const { createWorker } = await import("tesseract.js");
            const worker = await createWorker("eng");
            try {
              body = JSON.stringify({
                name: file.name,
                text: (await worker.recognize(file)).data.text,
              });
            } finally {
              await worker.terminate();
            }
          }
          const res = await fetch("/api/documents", { method: "POST", body });
          if (!res.ok) throw Error();
          router.push("/requests/" + (await res.json()).request.id);
        } catch {
          set("Choose a readable document up to 4 MB.");
        }
      }}
    >
      <h2 className="font-semibold">File from a document</h2>
      <p className="text-sm">
        Text, searchable PDF or image. Extracted fields are public. Use sample
        data only.
      </p>
      <input
        aria-label="Document"
        name="document"
        type="file"
        className="block file:underline"
        required
        accept=".txt,.pdf,.png,.jpg,.jpeg,.webp"
      />
      <Button disabled={message === "Reading…"}>Extract and file</Button>
      <span role="status">{message}</span>
    </form>
  );
}
