"use client";

import { Alert, AlertDescription } from "@landing-page/design-system";
import { useChatStreamState } from "@landing-page/utils/stream";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { ChatMessageShell } from "@/components/chat/chat-message-shell";
import Markdown from "@/components/markdown";
import { MessageItem } from "@/components/message/message-item";
import { buildSubmitMessageBody } from "@/lib/stream/chat-request";
import { useTRPC } from "@/lib/trpc";
import { ActionCard } from "../../_components/ActionCard";
import { ResponseSection } from "../../_components/ResponseSection";
import { ThreadHistoryLoading } from "../../_components/ThreadHistoryLoading";
import { PRESET_QUESTIONS } from "../../constants";
import type { ThreadCapabilityItem, ThreadPresetItem } from "../_types";
import { ThreadEmptyView } from "../_views/thread-empty-view";

/**
 * 流式对话页：历史记录用接口数据 + MessageItem 渲染；当前轮补充「问题」并保留 ResponseSection 流式输出。
 */

type AgentThreadContentProps = {
  threadId: string;
};

const capabilityItems: readonly ThreadCapabilityItem[] = [
  {
    icon: "search",
    title: "实时查询",
    description: "天气、指数、数据检索",
  },
  {
    icon: "sparkles",
    title: "内容生成",
    description: "拆解问题、整理方案",
  },
  {
    icon: "wrench",
    title: "工具调用",
    description: "按需执行邮件等任务",
  },
];

const presetItems: readonly ThreadPresetItem[] = PRESET_QUESTIONS.map(
  (preset, index) => ({
    ...preset,
    icon: index === 1 ? "arrow-up-right" : "sparkles",
  }),
);

export function AgentThreadContent({ threadId }: AgentThreadContentProps) {
  const trpc = useTRPC();

  const {
    data: historyMessages = [],
    isLoading: historyLoading,
    refetch: refetchHistory,
  } = useQuery({
    ...trpc.thread.detailMessages.queryOptions({ threadId }),
    staleTime: 0,
    refetchOnWindowFocus: false,
    enabled: !!threadId,
  });

  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(
    null,
  );

  const { state, send, loading, error } = useChatStreamState({
    onComplete: () => {
      void refetchHistory();
    },
  });
  const { messageId, blocks, streamingText, streamingTool } = state;
  // 流结束后继续显示当前轮，直到历史记录包含这条回复，再一起切换。
  const showPendingTurn =
    pendingUserMessage != null &&
    (loading || !historyMessages.some((message) => message.id === messageId));

  const handleSendText = (text: string) => {
    setPendingUserMessage(text);
    send({
      url: "/api/chat",
      body: buildSubmitMessageBody({ text, threadId }),
    });
  };

  const showEmptyState =
    !historyLoading &&
    historyMessages.length === 0 &&
    !loading &&
    pendingUserMessage == null;

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">
        <div className="flex min-h-0 flex-1 flex-col pt-6 sm:pt-8">
          {error != null ? (
            <Alert className="mb-4 border-destructive/30 text-destructive">
              <AlertDescription className="text-destructive">
                Error: {error}
              </AlertDescription>
            </Alert>
          ) : null}

          <Conversation className="min-h-0">
            <ConversationContent className="pb-0 [&>*:last-child]:mb-0">
              {historyLoading ? (
                <ThreadHistoryLoading />
              ) : showEmptyState ? (
                <ThreadEmptyView
                  title="What can I help you work through?"
                  description="Ask a question, request a lookup, or start from one of the examples below."
                  capabilities={capabilityItems}
                  presets={presetItems}
                  loading={loading}
                  onSelectPreset={handleSendText}
                />
              ) : (
                historyMessages.map((message) => (
                  <MessageItem key={message.id} m={message} />
                ))
              )}
              {showPendingTurn && pendingUserMessage != null && (
                <ChatMessageShell role="user">
                  <div className="wrap-break-word [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                    <Markdown>{pendingUserMessage}</Markdown>
                  </div>
                </ChatMessageShell>
              )}
              {showPendingTurn && (
                <ResponseSection
                  blocks={blocks}
                  streamingTool={streamingTool}
                  streamingText={streamingText}
                />
              )}
            </ConversationContent>
            <ConversationScrollButton aria-label="回到底部" title="回到底部" />
          </Conversation>
        </div>

        <div className="sticky bottom-0 shrink-0 bg-background pt-2 pb-4 sm:pb-6">
          <ActionCard
            messageId={messageId}
            loading={loading || historyLoading}
            showPresets={!showEmptyState && !historyLoading}
            onSend={({ text }) => handleSendText(text)}
          />
        </div>
      </div>
    </div>
  );
}
