"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useTRPC } from "@/lib/trpc";
import type { AgentHomeNote } from "./_types";
import { AgentHomeView } from "./_views/agent-home-view";

const notes: readonly AgentHomeNote[] = [
  {
    title: "Ask",
    text: "Start from a rough question.",
  },
  {
    title: "Think",
    text: "Let tools and context join in.",
  },
  {
    title: "Act",
    text: "Turn the answer into the next move.",
  },
];

export default function AgentPage() {
  const router = useRouter();
  const trpc = useTRPC();

  const createMutation = useMutation({
    ...trpc.thread.create.mutationOptions(),
    onSuccess: (data) => {
      const threadId = data.thread?.id;
      if (threadId) router.push(`/agent/${threadId}`);
    },
  });

  const handleNewChat = useCallback(() => {
    createMutation.mutate(undefined);
  }, [createMutation]);

  return (
    <AgentHomeView
      title="Start a new conversation"
      description="Talk to the AI assistant, get weather, query data, send email, or use it as a notebook that can actually answer back."
      ctaLabel="Start a new conversation"
      notes={notes}
      creating={createMutation.isPending}
      onCreateConversation={handleNewChat}
    />
  );
}
