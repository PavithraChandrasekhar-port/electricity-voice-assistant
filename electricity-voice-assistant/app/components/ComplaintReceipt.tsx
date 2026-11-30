"use client";

import {
  downloadComplaintReceiptPdf,
  formatComplaintDateTime,
  type ComplaintRegistration,
} from "../lib/complaint";

type ComplaintReceiptProps = {
  complaint: ComplaintRegistration;
  onViewConversation: () => void;
  onBackToAssistant: () => void;
};

export default function ComplaintReceipt({
  complaint,
  onViewConversation,
  onBackToAssistant,
}: ComplaintReceiptProps) {
  const rows = [
    { label: "Complaint number", value: complaint.complaintNumber },
    { label: "Customer ID", value: complaint.customerId },
    { label: "Complaint category", value: complaint.category },
    {
      label: "Date and time",
      value: formatComplaintDateTime(complaint.registeredAt),
    },
    { label: "Complaint status", value: complaint.status },
  ];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-1 py-2">
      <div className="w-full rounded-[28px] bg-slate-100 px-4 py-8 sm:px-8">
        <article className="rounded-3xl bg-white px-6 py-8 text-left shadow-[0_18px_50px_rgba(15,23,42,0.08)] sm:px-8">
          <div className="flex flex-col items-center text-center">
            <span
              className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100"
              aria-hidden="true"
            >
              <SuccessIcon />
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
              Complaint registered!
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Your complaint receipt is ready. Keep this for your records.
            </p>
          </div>

          <div className="my-6 border-t border-dashed border-slate-200" />

          <dl className="space-y-4">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-start justify-between gap-4"
              >
                <dt className="text-sm text-slate-500">{row.label}</dt>
                <dd className="text-right text-sm font-medium text-slate-900">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="my-6 border-t border-dashed border-slate-200" />

          <div className="rounded-2xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
              Next steps
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              {complaint.nextSteps}
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadComplaintReceiptPdf(complaint)}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <DownloadIcon />
            Download complaint receipt
          </button>
        </article>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onViewConversation}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            View conversation
          </button>
          <button
            type="button"
            onClick={onBackToAssistant}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to assistant
          </button>
        </div>
      </div>
    </div>
  );
}

function SuccessIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 6 9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
