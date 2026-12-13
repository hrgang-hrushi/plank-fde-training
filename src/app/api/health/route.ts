import { connection } from "next/server";
import { config } from "@/lib/config";

export async function GET() {
  // Opt out of prerendering, so the response comes from the running server.
  await connection();
  return Response.json({ status: "ok", commit: config.commit });
}
