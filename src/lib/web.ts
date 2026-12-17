import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { config } from "@/lib/config";

const MAX_BYTES = 100_000;
const timeout = 10_000;

function publicAddress(address: string): boolean {
  if (address.includes(":")) {
    const value = address.toLowerCase();
    return !(
      /^(::1|::|fc|fd|fe[89ab]|ff)/.test(value) || value.startsWith("::ffff:")
    );
  }
  const [a, b] = address.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

async function checkUrl(value: string): Promise<URL> {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error("Only public HTTP(S) URLs are allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true });
  if (
    !addresses.length ||
    addresses.some(({ address }) => !publicAddress(address))
  )
    throw new Error("Private or local URLs are not allowed.");
  return url;
}

export async function fetchPage(value: string, fetcher: typeof fetch = fetch) {
  const url = await checkUrl(value);
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(timeout),
    redirect: "error",
    headers: { accept: "text/html,text/plain" },
  });
  if (!response.ok) throw new Error(`Page returned HTTP ${response.status}.`);
  const type = response.headers.get("content-type") ?? "";
  if (!/^text\/(html|plain)/i.test(type))
    throw new Error("Page is not HTML or plain text.");
  if (Number(response.headers.get("content-length")) > MAX_BYTES)
    throw new Error("Page exceeds the 100 KB limit.");
  const reader = response.body?.getReader();
  if (!reader) return { html: "", url: url.href, type };
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Page exceeds the 100 KB limit.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const html = new TextDecoder().decode(Buffer.concat(chunks));
  return { html, url: url.href, type };
}

export async function readPage(
  value: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const { html, type } = await fetchPage(value, fetcher);
  return type.includes("html")
    ? html
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : html;
}

export type SearchResult = { title: string; url: string; description: string };
export async function searchWeb(
  query: string,
  fetcher: typeof fetch = fetch,
): Promise<SearchResult[]> {
  if (!config.braveSearchKey)
    throw new Error("Set BRAVE_SEARCH_API_KEY to enable web search.");
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", "5");
  const response = await fetcher(url, {
    headers: {
      "X-Subscription-Token": config.braveSearchKey,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`Search returned HTTP ${response.status}.`);
  const body = (await response.json()) as {
    web?: { results?: SearchResult[] };
  };
  return (body.web?.results ?? []).map(({ title, url, description }) => ({
    title,
    url,
    description,
  }));
}
