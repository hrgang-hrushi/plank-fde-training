import { formatLabel } from "@/components/request-badges";
import type { TeamCount } from "@/lib/requests/summary";

/**
 * A horizontal bar per team, scaled to the largest count. Each row is a text
 * label and a number, so the chart reads the same without the bars.
 */
export function TeamBarChart({ data }: { data: readonly TeamCount[] }) {
  const max = Math.max(0, ...data.map((row) => row.count));

  return (
    <ul className="flex flex-col gap-2">
      {data.map(({ team, count }) => (
        <li
          key={team}
          title={`${formatLabel(team)}: ${count} open ${count === 1 ? "request" : "requests"}`}
          className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3 rounded-sm py-0.5 hover:bg-muted"
        >
          <span className="truncate text-sm text-muted-foreground">
            {formatLabel(team)}
          </span>
          <div className="h-3" aria-hidden="true">
            {count > 0 && (
              <div
                data-bar={team}
                style={{ width: `${(count / max) * 100}%` }}
                className="h-full rounded-r-[4px] bg-primary"
              />
            )}
          </div>
          <span className="text-right text-sm font-medium tabular-nums">
            {count}
          </span>
        </li>
      ))}
    </ul>
  );
}
