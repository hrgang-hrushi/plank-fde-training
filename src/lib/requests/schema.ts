import { z } from "zod";

export const TEAMS = [
  "operations",
  "finance",
  "support",
  "engineering",
  "people",
] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const STATUSES = ["open", "in_progress", "done", "cancelled"] as const;

export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const DETAILS_MAX = 2000;
export const ASSIGNEE_MAX = 80;

export const RequestInputSchema = z.object({
  title: z.string().trim().min(TITLE_MIN).max(TITLE_MAX),
  details: z.string().trim().max(DETAILS_MAX).default(""),
  team: z.enum(TEAMS),
  priority: z.enum(PRIORITIES).default("medium"),
});

export const StatusSchema = z.enum(STATUSES);

/** A person's name, trimmed; empty means nobody, stored as null. */
export const AssigneeSchema = z
  .string()
  .trim()
  .max(ASSIGNEE_MAX)
  .transform((name) => (name === "" ? null : name));

export const RequestSchema = RequestInputSchema.extend({
  id: z.string(),
  status: StatusSchema,
  assignee: z.string().min(1).max(ASSIGNEE_MAX).nullable(),
  createdAt: z.iso.datetime(),
});

/** Validated input, with defaults applied. */
export type RequestInput = z.infer<typeof RequestInputSchema>;
/** Raw input before validation, e.g. from a form or request body. */
export type RequestDraft = z.input<typeof RequestInputSchema>;
export type WorkRequest = Readonly<z.infer<typeof RequestSchema>>;
export type Team = (typeof TEAMS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
