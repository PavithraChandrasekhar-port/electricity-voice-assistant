"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  extractComplaintFieldsFromTranscript,
  type ComplaintDraft,
} from "../lib/complaint";
import type { ConversationMessage } from "./ConversationPanel";

type ComplaintReviewProps = {
  messages: ConversationMessage[];
  isEmptyTranscript: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmitDemo: (draft: ComplaintDraft) => void;
  onViewConversation: () => void;
  onStartNewConversation: () => void;
  onRetryConversation: () => void;
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100";

export default function ComplaintReview({
  messages,
  isEmptyTranscript,
  isSubmitting,
  submitError,
  onSubmitDemo,
  onViewConversation,
  onStartNewConversation,
  onRetryConversation,
}: ComplaintReviewProps) {
  const [draft, setDraft] = useState<ComplaintDraft>(() =>
    extractComplaintFieldsFromTranscript(messages),
  );

  useEffect(() => {
    setDraft(extractComplaintFieldsFromTranscript(messages));
  }, [messages]);

  if (isEmptyTranscript) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center px-1 py-2">
        <div className="w-full rounded-[28px] bg-[#f3f4f6] px-4 py-8 sm:px-8">
          <div className="rounded-3xl bg-white px-6 py-8 text-center shadow-[0_18px_50px_rgba(15,23,42,0.08)] sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-600">
              Demo-ready review
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              No conversation transcript yet
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              The call ended without any customer or assistant messages, so we
              cannot invent complaint details. Start another conversation or
              open the transcript panel to confirm.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onRetryConversation}
                className="inline-flex flex-1 items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                Retry conversation
              </button>
              <button
                type="button"
                onClick={onStartNewConversation}
                className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Back to assistant
              </button>
            </div>
            <button
              type="button"
              onClick={onViewConversation}
              className="mt-4 text-sm font-medium text-cyan-700 transition hover:text-cyan-800"
            >
              View conversation
            </button>
          </div>
        </div>
      </div>
    );
  }

  const update =
    (key: keyof ComplaintDraft) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft((prev) => ({ ...prev, [key]: event.target.value }));
    };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-1 py-2">
      <div className="w-full rounded-[28px] bg-[#f3f4f6] px-4 py-8 sm:px-8">
        <form
          className="rounded-3xl bg-white px-6 py-8 text-left shadow-[0_18px_50px_rgba(15,23,42,0.08)] sm:px-8"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isSubmitting) onSubmitDemo(draft);
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-600">
            Simulation · not filed with TNEB
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
            Review demo complaint
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Fields were extracted from your conversation when possible. Edit
            anything missing or incorrect before submitting the demo receipt.
            Empty fields become &quot;Not provided&quot;.
          </p>

          <div className="mt-7 space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Customer ID
              <input
                className={fieldClass}
                value={draft.customerId}
                onChange={update("customerId")}
                placeholder="Not provided"
                disabled={isSubmitting}
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Complaint category
              <input
                className={fieldClass}
                value={draft.category}
                onChange={update("category")}
                placeholder="Not provided"
                disabled={isSubmitting}
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Location
              <input
                className={fieldClass}
                value={draft.location}
                onChange={update("location")}
                placeholder="Not provided"
                disabled={isSubmitting}
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Issue description
              <textarea
                className={`${fieldClass} min-h-24 resize-y`}
                value={draft.description}
                onChange={update("description")}
                placeholder="Not provided"
                disabled={isSubmitting}
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Additional notes
              <textarea
                className={`${fieldClass} min-h-20 resize-y`}
                value={draft.notes}
                onChange={update("notes")}
                placeholder="Optional"
                disabled={isSubmitting}
              />
            </label>
          </div>

          {submitError ? (
            <p className="mt-4 text-sm text-rose-600" role="alert">
              {submitError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Submitting demo complaint…" : "Submit demo complaint"}
          </button>

          <p className="mt-3 text-center text-xs leading-5 text-slate-400">
            This only creates a labelled DEMO receipt in the browser. No API
            call is made to TNEB or Sarvam.
          </p>
        </form>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onViewConversation}
            disabled={isSubmitting}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            View conversation
          </button>
          <button
            type="button"
            onClick={onStartNewConversation}
            disabled={isSubmitting}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Start new conversation
          </button>
        </div>
      </div>
    </div>
  );
}
