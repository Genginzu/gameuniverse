"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";

import { formatMessageDate } from "@/lib/utils/discussion-utils";
import type { Message } from "@/types/discussion";

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
}

export default memo(function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  const t = useTranslations("discussions");
  const timestamp = formatMessageDate(message.createdAt, {
    justNow: t("timeJustNow"),
    minutesAgo: (min) => t("timeMinutesAgo", { min }),
    hoursAgo: (hours) => t("timeHoursAgo", { hours }),
  });

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`} data-testid="message-bubble">
      <div
        className={`max-w-[85%] px-3.5 py-2.5 transition-all duration-300 sm:max-w-[75%] sm:px-4 ${
          isOwn
            ? "border-editorial-line bg-editorial-3 rounded-2xl rounded-br-md border text-white shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
            : "bg-editorial-accent/15 border-editorial-accent/60 rounded-2xl rounded-bl-md border text-white"
        }`}
        data-testid={isOwn ? "message-own" : "message-received"}
      >
        <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
          {message.content}
        </p>
        <span
          className={`mt-1 block text-[10px] ${isOwn ? "text-editorial-muted" : "text-white/60"}`}
          aria-label={t("sentAt", { time: timestamp })}
        >
          {timestamp}
        </span>
      </div>
    </div>
  );
});
