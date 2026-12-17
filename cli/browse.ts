import { browseInvoice } from "@/lib/browser-agent";

void browseInvoice(process.argv.slice(2).join(" "), ({ why }) =>
  console.log(why),
)
  .then((result) => console.log(JSON.stringify(result)))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
