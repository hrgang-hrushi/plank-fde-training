import { Inngest } from "inngest";
import { config } from "@/lib/config";
export const enabled = Boolean(config.inngestEvent && config.inngestSigning);
export const inngest = new Inngest({
  id: "workbot",
  eventKey: config.inngestEvent,
  signingKey: config.inngestSigning,
  isDev: false,
});
