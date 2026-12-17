import { serve } from "inngest/next";
import { inngest, enabled } from "@/inngest/client";
import { approval, daily } from "@/inngest/functions";
const handlers = serve({ client: inngest, functions: [approval, daily] });
const disabled = async () => new Response(null, { status: 404 });
export const GET = enabled ? handlers.GET : disabled;
export const POST = enabled ? handlers.POST : disabled;
export const PUT = enabled ? handlers.PUT : disabled;
