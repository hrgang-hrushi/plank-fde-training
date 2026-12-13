import { Badge } from "@/components/ui/badge";
import type { Priority, Status, Team } from "@/lib/requests/schema";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

const PRIORITY_VARIANT: Record<Priority, BadgeVariant> = {
  low: "outline",
  medium: "secondary",
  high: "default",
  urgent: "destructive",
};

const STATUS_VARIANT: Record<Status, BadgeVariant> = {
  open: "default",
  in_progress: "secondary",
  done: "outline",
  cancelled: "outline",
};

/** "in_progress" → "In progress" */
export function formatLabel(value: string): string {
  const words = value.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <Badge variant={PRIORITY_VARIANT[priority]}>{formatLabel(priority)}</Badge>
  );
}

export function TeamBadge({ team }: { team: Team }) {
  return <Badge variant="outline">{formatLabel(team)}</Badge>;
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge variant={STATUS_VARIANT[status]}>{formatLabel(status)}</Badge>;
}
