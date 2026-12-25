"use client";

import {
  Button,
  Card,
  CardContent,
  DsIcon,
  Input,
  Spinner,
} from "@landing-page/design-system";
import { useCallback, useState } from "react";
import { PRESET_QUESTIONS } from "../constants";

type ActionCardProps = {
  messageId: string | null;
  loading: boolean;
  onSend: ({ text }: { text: string }) => void;
  showPresets?: boolean;
};

export function ActionCard({
  loading,
  onSend,
  showPresets = true,
}: ActionCardProps) {
  const [inputValue, setInputValue] = useState("");

  const handleSendText = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t || loading) return;
      onSend({ text: t });
    },
    [loading, onSend],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!inputValue.trim() || loading) return;
      handleSendText(inputValue);
      setInputValue("");
    },
    [inputValue, loading, handleSendText],
  );

  return (
    <Card className="z-10">
      <CardContent className="flex flex-col gap-3 p-3">
        {showPresets ? (
          <div className="flex flex-wrap gap-2">
            {PRESET_QUESTIONS.map((preset) => (
              <Button
                key={preset.text}
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => handleSendText(preset.text)}
                className="text-xs"
              >
                {preset.label}
              </Button>
            ))}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            type="text"
            placeholder="输入问题后发送…"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={loading}
            className="min-w-0 flex-1"
            aria-label="输入消息"
          />
          <Button
            type="submit"
            disabled={loading || !inputValue.trim()}
            size="md"
            className="shrink-0"
          >
            {loading ? (
              <Spinner size="md" aria-hidden />
            ) : (
              <>
                <DsIcon name="arrow-up" size="md" aria-hidden />
                发送
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
