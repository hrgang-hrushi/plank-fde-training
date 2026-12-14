import { connection } from "next/server";
import { config } from "@/lib/config";
import { checkDatabase } from "@/lib/db";

const SERVICE_UNAVAILABLE = 503;

export async function GET() {
  // Opt out of prerendering, so the response comes from the running server.
  await connection();
  const isDatabaseUp = await checkDatabase();
  return Response.json(
    {
      status: isDatabaseUp ? "ok" : "error",
      commit: config.commit,
      database: isDatabaseUp ? "ok" : "unreachable",
    },
    { status: isDatabaseUp ? 200 : SERVICE_UNAVAILABLE },
  );
}
