import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import ErrorPage from "./error";

describe("the error boundary page", () => {
  test("says something went wrong and offers a retry, without the error's message", () => {
    const error = Object.assign(new Error("connection refused at 10.0.0.5"), {
      digest: "abc123",
    });

    const html = renderToStaticMarkup(
      <ErrorPage error={error} retry={() => {}} />,
    );

    expect(html).toContain("Something went wrong");
    expect(html).toContain("Try again");
    expect(html).toContain("abc123");
    expect(html).not.toContain("connection refused");
  });

  test("renders when the thrown value is not an Error", () => {
    const html = renderToStaticMarkup(
      <ErrorPage error="boom" retry={() => {}} />,
    );

    expect(html).toContain("Something went wrong");
  });
});
