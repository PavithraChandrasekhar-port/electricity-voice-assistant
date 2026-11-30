"use client";

import { useState } from "react";
import VoiceAssistant from "./components/VoiceAssistant";

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "ta", label: "தமிழ்" },
  { id: "hi", label: "हिन्दी" },
] as const;

type LanguageId = (typeof LANGUAGES)[number]["id"];

const LANGUAGE_LABELS: Record<LanguageId, string> = {
  en: "English",
  ta: "தமிழ்",
  hi: "हिन्दी",
};

export default function Home() {
  const [language, setLanguage] = useState<LanguageId>("en");

  return (
    <div className="power-ambient relative flex min-h-full flex-1 flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 50% 38%, rgba(34, 211, 238, 0.08), transparent 42%)",
        }}
      />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8 sm:py-7">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/30"
            aria-hidden="true"
          >
            <BoltIcon />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-cyan-200/80">
              TNEB
            </p>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white sm:text-base">
              Power Assist
            </p>
          </div>
        </div>

        <nav aria-label="Language" className="flex items-center gap-4 sm:gap-6">
          {LANGUAGES.map((option) => {
            const active = language === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setLanguage(option.id)}
                className={`text-sm transition ${
                  active
                    ? "font-medium text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
                aria-pressed={active}
              >
                {option.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-5 pb-12 pt-4 text-center sm:px-8 sm:pt-8">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.15]">
          Electricity support, just a conversation away.
        </h1>
        <p className="mt-4 max-w-xl text-base text-slate-400 sm:text-lg">
          Speak naturally. We&apos;ll help you figure it out.
        </p>

        <div className="mt-8 w-full sm:mt-12">
          <VoiceAssistant languageLabel={LANGUAGE_LABELS[language]} />
        </div>
      </main>
    </div>
  );
}

function BoltIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M13 2 4.5 13.5h6L9 22l10-13h-6L13 2Z" />
    </svg>
  );
}
