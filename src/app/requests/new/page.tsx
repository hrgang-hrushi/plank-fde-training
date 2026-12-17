import { DocumentUpload } from "@/components/document-upload";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { Track } from "@/lib/analytics";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "New request" };

export default function NewRequestPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">New request</h1>
          <p className="text-muted-foreground">
            Ask a team for help. You can find the request in the list once
            it&apos;s filed.
          </p>
        </div>
        <RequestForm />
        <DocumentUpload />
      </main>
      <Track event="request_form_viewed" properties={{}} />
    </div>
  );
}
