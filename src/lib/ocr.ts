import { spawn } from "node:child_process";

export function readImage(image: Buffer): Promise<string> {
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
    child.stdin.end(image);
  });
}
