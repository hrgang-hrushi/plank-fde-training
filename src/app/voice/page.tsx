import { SiteHeader } from "@/components/site-header";
import { VoiceLine } from "@/components/voice-line";

export default function VoicePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <SiteHeader />
      <main className="space-y-4">
        <h1 className="text-2xl font-semibold">Support voice line</h1>
        <p>
          Describe the issue by typing or using your browser’s speech
          recognition. WorkBot asks one follow-up before filing a request.
        </p>
        <VoiceLine />
      </main>
    </div>
  );
}
