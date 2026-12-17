"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function InvestigateButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="outline"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "Investigating…" : "Investigate"}
    </Button>
  );
}
