import { connection } from "next/server";
import { readPage } from "@/lib/web";
import { extractLocal } from "@/lib/extract";
import { fileDocument } from "@/lib/documents";
import { Source, Text } from "./types";
export const maxDuration = 120;
export async function POST(req: Request) {
  await connection();
  let text: string,
    name = "Submitted text";
  try {
    if (Number(req.headers.get("content-length")) > 4100000) throw Error();
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const f = (await req.formData()).get("document");
      if (!(f instanceof File) || f.size > 4000000) throw Error();
      name = f.name.slice(0, 255);
      if (f.type === "application/pdf") {
        const { extractText } = await import("unpdf");
        text = (
          await extractText(new Uint8Array(await f.arrayBuffer()), {
            mergePages: true,
          })
        ).text;
      } else if (f.type === "text/plain") text = await f.text();
      else throw Error();
    } else {
      const input = Source.parse(await req.json());
      if ("url" in input) {
        text = await readPage(input.url);
        name = new URL(input.url).hostname;
      } else {
        text = input.text;
        name = input.name ?? name;
      }
    }
    text = Text.parse(text);
    if (name.includes("\0")) throw Error();
  } catch {
    return Response.json(
      {
        error: "Invalid request",
        issues: [
          {
            code: "invalid_source",
            path: [],
            message: "Choose readable text, a text PDF or a public page.",
          },
        ],
      },
      { status: 400 },
    );
  }
  return Response.json(await fileDocument(name, extractLocal(text)), {
    status: 201,
  });
}
