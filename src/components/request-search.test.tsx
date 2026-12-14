import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { RequestSearch } from "@/components/request-search";

// next/form needs the App Router; a plain form is enough to check the markup.
vi.mock("next/form", () => ({
  default: (props: React.ComponentProps<"form">) => <form {...props} />,
}));

function hiddenInputs(html: string): string[] {
  return [
    ...html.matchAll(/<input type="hidden" name="(\w+)" value="(\w+)"/g),
  ].map(([, name, value]) => `${name}=${value}`);
}

describe("RequestSearch", () => {
  test("submits q to the request list as a labelled search", () => {
    const html = renderToStaticMarkup(<RequestSearch filters={{}} />);

    expect(html).toContain('role="search"');
    expect(html).toContain('action="/requests"');
    expect(html).toMatch(
      /<label[^>]*for="request-search"[^>]*>Search<\/label>/,
    );
    expect(html).toMatch(/<input[^>]*id="request-search"[^>]*name="q"/);
  });

  test("shows the current search", () => {
    const html = renderToStaticMarkup(
      <RequestSearch filters={{ q: "new laptop" }} />,
    );

    expect(html).toContain('value="new laptop"');
  });

  test("keeps the team and status filters when searching", () => {
    const html = renderToStaticMarkup(
      <RequestSearch filters={{ team: "support", status: "open" }} />,
    );

    expect(hiddenInputs(html)).toEqual(["team=support", "status=open"]);
  });

  test("sends no hidden fields when no filter is set", () => {
    const html = renderToStaticMarkup(<RequestSearch filters={{ q: "x" }} />);

    expect(hiddenInputs(html)).toEqual([]);
  });
});
