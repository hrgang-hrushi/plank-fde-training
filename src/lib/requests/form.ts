import { z } from "zod";
import { RequestInputSchema, type RequestInput } from "./schema";

type Field = keyof RequestInput;

export type RequestFormState = {
  errors: Partial<Record<Field, string[]>>;
  values: Record<Field, string>;
};

export const EMPTY_REQUEST_FORM: RequestFormState = {
  errors: {},
  values: { title: "", details: "", team: "", priority: "medium" },
};

export type ParseRequestFormResult =
  { ok: true; input: RequestInput } | { ok: false; state: RequestFormState };

function readValues(formData: FormData): Record<Field, string> {
  const read = (field: Field) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };
  return {
    title: read("title"),
    details: read("details"),
    team: read("team"),
    priority: read("priority"),
  };
}

/** Validates the intake form. On failure, returns field errors and the values entered. */
export function parseRequestForm(formData: FormData): ParseRequestFormResult {
  const values = readValues(formData);
  const parsed = RequestInputSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };

  const { fieldErrors } = z.flattenError(parsed.error);
  return { ok: false, state: { errors: fieldErrors, values } };
}
