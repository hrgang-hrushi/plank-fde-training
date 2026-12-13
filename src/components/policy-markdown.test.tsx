import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { PolicyMarkdown } from "@/components/policy-markdown";

describe("PolicyMarkdown", () => {
  test("renders Markdown as HTML inside a typography container", () => {
    const html = renderToStaticMarkup(
      <PolicyMarkdown
        source={"## Booking\n\nBook **early**.\n\n- one\n- two"}
      />,
    );

    expect(html).toContain('class="prose');
    expect(html).toContain("<h2>Booking</h2>");
    expect(html).toContain("<strong>early</strong>");
    expect(html).toContain("<li>one</li>");
  });

  test("does not inject raw HTML from the source", () => {
    const html = renderToStaticMarkup(
      <PolicyMarkdown
        source={
          '<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\nSafe text.'
        }
      />,
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror");
    expect(html).toContain("Safe text.");
  });

  test("drops javascript: links", () => {
    const html = renderToStaticMarkup(
      <PolicyMarkdown source={"[click me](javascript:alert(1))"} />,
    );

    expect(html).toContain("click me");
    expect(html).not.toContain("javascript:");
  });
});
