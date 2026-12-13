import Markdown from "react-markdown";

/**
 * Renders a policy body. react-markdown builds React elements, never
 * innerHTML; `skipHtml` drops raw HTML in the source, and its default URL
 * transform strips unsafe link schemes such as `javascript:`.
 */
export function PolicyMarkdown({ source }: { source: string }) {
  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none">
      <Markdown skipHtml>{source}</Markdown>
    </div>
  );
}
