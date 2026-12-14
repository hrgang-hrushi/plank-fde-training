import Form from "next/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { REQUESTS_PATH, type RequestFilters } from "@/lib/requests/filters";

/**
 * The search box on the request list. It submits `?q=` with GET, keeping the
 * team and status filters, so a search works without JavaScript too.
 */
export function RequestSearch({ filters }: { filters: RequestFilters }) {
  return (
    <Form
      action={REQUESTS_PATH}
      role="search"
      className="flex items-center gap-1"
    >
      <label
        htmlFor="request-search"
        className="w-14 text-sm text-muted-foreground"
      >
        Search
      </label>
      {filters.team && <input type="hidden" name="team" value={filters.team} />}
      {filters.status && (
        <input type="hidden" name="status" value={filters.status} />
      )}
      <Input
        // Remount when the search changes, so the box shows the current one.
        key={filters.q ?? ""}
        id="request-search"
        type="search"
        name="q"
        defaultValue={filters.q}
        placeholder="Title or details"
        className="max-w-xs"
      />
      <Button type="submit" variant="outline">
        Search
      </Button>
    </Form>
  );
}
