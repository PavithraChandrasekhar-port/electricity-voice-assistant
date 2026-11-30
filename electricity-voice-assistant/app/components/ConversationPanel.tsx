"use client";

import { useEffect, useRef } from "react";

export type ConversationMessage = {
  id: string;
  role: "user" | "agent";
  content: string;
  timestamp: string;
};

type ConversationPanelProps = {
  open: boolean;
  onClose: () => void;
  messages: ConversationMessage[];
  languageLabel: string;
};

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export default function ConversationPanel({
  open,
  onClose,
  messages,
  languageLabel,
}: ConversationPanelProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ block: "end" });
  }, [open, messages]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        aria-label="Close conversation panel"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversation-panel-title"
        className="relative flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#07111f] text-left shadow-2xl sm:max-w-lg"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2
              id="conversation-panel-title"
              className="text-lg font-semibold text-white"
            >
              Conversation
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Language: <span className="text-cyan-100">{languageLabel}</span>
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-slate-200 transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            aria-label="Close conversation"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
              <p className="text-sm font-medium text-slate-200">
                No conversation yet
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Start speaking with the assistant and your messages will appear
                here.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <li
                    key={message.id}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? "bg-cyan-500/15 text-cyan-50"
                          : "bg-white/5 text-slate-100"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
                          {isUser ? "Customer" : "Assistant"}
                        </span>
                        <time
                          className="text-[11px] text-slate-500"
                          dateTime={message.timestamp}
                        >
                          {formatMessageTime(message.timestamp)}
                        </time>
                      </div>
                      <p className="text-sm leading-6">{message.content}</p>
                    </div>
                  </li>
                );
              })}
              <div ref={listEndRef} />
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
