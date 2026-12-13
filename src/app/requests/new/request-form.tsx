"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_REQUEST_FORM } from "@/lib/requests/form";
import { PRIORITIES, TEAMS } from "@/lib/requests/schema";
import { submitRequest, type SubmitState } from "./actions";

const INITIAL_STATE: SubmitState = { ...EMPTY_REQUEST_FORM, attempt: 0 };

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {messages[0]}
    </p>
  );
}

export function RequestForm() {
  const [state, formAction, isPending] = useActionState(
    submitRequest,
    INITIAL_STATE,
  );
  const { errors, values } = state;

  return (
    // The key remounts the form after each failed submit, so the fields show
    // the values that were entered rather than resetting to empty.
    <form
      key={state.attempt}
      action={formAction}
      className="flex flex-col gap-5"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          defaultValue={values.title}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "title-error" : undefined}
        />
        <FieldError id="title-error" messages={errors.title} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="details">Details</Label>
        <Textarea
          id="details"
          name="details"
          rows={5}
          defaultValue={values.details}
          aria-invalid={Boolean(errors.details)}
          aria-describedby={errors.details ? "details-error" : undefined}
        />
        <FieldError id="details-error" messages={errors.details} />
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex flex-col gap-2">
          <Label htmlFor="team">Team</Label>
          <NativeSelect
            id="team"
            name="team"
            defaultValue={values.team}
            aria-invalid={Boolean(errors.team)}
            aria-describedby={errors.team ? "team-error" : undefined}
          >
            <NativeSelectOption value="" disabled>
              Choose a team
            </NativeSelectOption>
            {TEAMS.map((team) => (
              <NativeSelectOption key={team} value={team}>
                {team}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id="team-error" messages={errors.team} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="priority">Priority</Label>
          <NativeSelect
            id="priority"
            name="priority"
            defaultValue={values.priority}
            aria-invalid={Boolean(errors.priority)}
            aria-describedby={errors.priority ? "priority-error" : undefined}
          >
            {PRIORITIES.map((priority) => (
              <NativeSelectOption key={priority} value={priority}>
                {priority}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id="priority-error" messages={errors.priority} />
        </div>
      </div>

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Filing…" : "File request"}
        </Button>
      </div>
    </form>
  );
}
