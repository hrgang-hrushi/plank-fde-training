import { z } from "zod";

const text = z.string().nullable();
const texts = z.array(z.string());
const amount = z.number().nullable();
const date = z.iso.date().nullable();
export const schemas = {
  invoice: z.object({
    vendor: text,
    number: text,
    date,
    dueDate: date,
    currency: text,
    lines: z.array(z.object({ description: z.string(), amount: z.number() })),
    subtotal: amount,
    tax: amount,
    total: amount,
    terms: text,
  }),
  email: z.object({
    from: text,
    to: texts,
    subject: text,
    intent: z.enum(["question", "request", "information", "complaint"]),
    actions: texts,
    urgency: z.enum(["low", "medium", "high"]),
  }),
  letter: z.object({
    from: text,
    to: text,
    date,
    subject: text,
    summary: text,
    fields: z.array(z.object({ name: z.string(), value: z.string() })),
    requested: text,
  }),
  job: z.object({
    title: text,
    company: text,
    location: text,
    salaryRange: text,
    requirements: texts,
    responsibilities: texts,
    workplace: z.enum(["remote", "hybrid", "onsite"]).nullable(),
  }),
};

export const DocumentKind = z.enum(["invoice", "email", "letter", "job"]);
export type DocumentKind = z.infer<typeof DocumentKind>;
