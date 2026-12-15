import { Chat } from "@/components/chat/chat";

export default function AssistantPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Assistant</h1>
      <Chat id="admin-assistant" panel />
    </div>
  );
}
