"use client";

import {
  downloadComplaintReceiptPdf,
  formatComplaintDateTime,
  type ComplaintRegistration,
} from "../lib/complaint";

type ComplaintReceiptProps = {
  complaint: ComplaintRegistration;
  onViewConversation: () => void;
  onStartNewConversation: () => void;
  onClose?: () => void;
};

export default function ComplaintReceipt({
  complaint,
  onViewConversation,
  onStartNewConversation,
  onClose,
}: ComplaintReceiptProps) {
  const rows = [
    {
      label: "Complaint number",
      value: complaint.complaintNumber,
      demo: complaint.complaintNumber.startsWith("DEMO-"),
    },
    { label: "Customer ID", value: complaint.customerId },
    { label: "Complaint type", value: complaint.category },
    { label: "Location", value: complaint.location },
    {
      label: "Date and time",
      value: formatComplaintDateTime(complaint.registeredAt),
    },
    { label: "Status", value: complaint.status },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col items-center px-1 py-2 sm:max-w-md">
      <div className="w-full rounded-[28px] bg-[#f3f4f6] px-3 py-6 sm:px-6 sm:py-8">
        <article className="relative rounded-[28px] bg-white px-6 py-8 text-left shadow-[0_20px_50px_rgba(15,23,42,0.08)] sm:px-8">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-50 hover:text-slate-600"
              aria-label="Close receipt"
            >
              <CloseIcon />
            </button>
          ) : null}

          <div className="flex flex-col items-center text-center">
            <span
              className="inline-flex h-14 w-14 items-center justify-center rounded-full"
              style={{ backgroundColor: "#DEF7EC", color: "#03543F" }}
              aria-hidden="true"
            >
              <SuccessIcon />
            </span>
            <h2 className="mt-5 text-[1.65rem] font-bold tracking-tight text-slate-950">
              Complaint registered!
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Your complaint has been successfully submitted.
            </p>
          </div>

          <div className="my-7 border-t border-slate-200" />

          <div>
            <h3 className="text-base font-bold text-slate-950">
              Complaint details
            </h3>
            <dl className="mt-5 space-y-4">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-start justify-between gap-4"
                >
                  <dt className="text-sm text-slate-500">{row.label}</dt>
                  <dd className="flex flex-col items-end gap-1 text-right text-sm font-bold text-slate-950">
                    <span>{row.value}</span>
                    {"demo" in row && row.demo ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        DEMO reference
                      </span>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="my-7 border-t border-slate-200" />

          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-950">
                What&apos;s next?
              </h3>
              <span
                className="rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: "#DEF7EC", color: "#03543F" }}
              >
                Submitted
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {complaint.nextSteps ||
                "Your complaint has been recorded. Keep your complaint number for future reference."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadComplaintReceiptPdf(complaint)}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 py-3.5 text-sm font-bold text-slate-900 transition hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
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
            onClick={onStartNewConversation}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Start new conversation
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
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
