import type { ConversationMessage } from "../components/ConversationPanel";

/**
 * Complaint registration payload for the success receipt.
 * Produced by local mock submission until a real complaint API is wired.
 */
export type ComplaintRegistration = {
  complaintNumber: string;
  customerId: string;
  /** Shown as "Complaint type" on the receipt */
  category: string;
  location: string;
  description: string;
  /** ISO 8601 timestamp when registration completed */
  registeredAt: string;
  status: string;
  nextSteps: string;
};

/** Editable draft shown on the review screen before demo submission. */
export type ComplaintDraft = {
  customerId: string;
  category: string;
  location: string;
  description: string;
  notes: string;
};

export type ComplaintRegistrationSuccess = {
  success: true;
  complaint: ComplaintRegistration;
};

export type ComplaintRegistrationFailure = {
  success: false;
  error?: string;
};

export type ComplaintRegistrationResponse =
  | ComplaintRegistrationSuccess
  | ComplaintRegistrationFailure;

export const NOT_PROVIDED = "Not provided";

export function isComplaintRegistrationSuccess(
  response: ComplaintRegistrationResponse,
): response is ComplaintRegistrationSuccess {
  return (
    response.success === true &&
    typeof response.complaint?.complaintNumber === "string" &&
    response.complaint.complaintNumber.trim().length > 0 &&
    typeof response.complaint.customerId === "string" &&
    typeof response.complaint.category === "string" &&
    typeof response.complaint.location === "string" &&
    typeof response.complaint.description === "string" &&
    typeof response.complaint.registeredAt === "string" &&
    typeof response.complaint.status === "string" &&
    typeof response.complaint.nextSteps === "string"
  );
}

function firstMatch(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim();
    if (value) return value.replace(/[.,;:]+$/, "");
  }
  return null;
}

/**
 * Extract fields from the live transcript only.
 * Missing details stay empty strings so the review form can show placeholders
 * without inventing customer data.
 */
export function extractComplaintFieldsFromTranscript(
  messages: ConversationMessage[],
): ComplaintDraft {
  const userLines = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content.trim())
    .filter(Boolean);
  const haystack = messages.map((m) => m.content).join("\n");

  const customerId =
    firstMatch(haystack, [
      /(?:customer\s*(?:id|number|no\.?)|consumer\s*(?:id|number|no\.?)|sc\s*(?:number|no\.?)|service\s*connection\s*(?:number|no\.?)|account\s*(?:number|no\.?))\s*[:\-]?\s*([A-Za-z0-9\-\/]{4,})/i,
      /\b(?:CID|SC)\s*[:\-]?\s*([A-Za-z0-9\-\/]{4,})\b/i,
    ]) ?? "";

  const location =
    firstMatch(haystack, [
      /(?:location|area|locality|address)\s*[:\-]?\s*([A-Za-z0-9 ,.\-\/]{3,80}?)(?:\.|$|\n)/i,
      /(?:near|in|at)\s+([A-Za-z][A-Za-z0-9 ,.\-]{2,60}?)(?:\.|$|\n)/i,
    ]) ?? "";

  let category = "";
  const categoryRules: Array<{ label: string; pattern: RegExp }> = [
    {
      label: "Power outage",
      pattern:
        /\b(outage|no power|power cut|blackout|electricity (?:is )?down|supply (?:is )?off)\b/i,
    },
    {
      label: "Billing",
      pattern: /\b(bill|billing|overcharge|wrong amount|invoice)\b/i,
    },
    { label: "Meter issue", pattern: /\b(meter|reading|faulty meter)\b/i },
    { label: "Payment", pattern: /\b(payment|paid|transaction|upi)\b/i },
    {
      label: "Voltage fluctuation",
      pattern: /\b(voltage|fluctuation|low voltage|high voltage)\b/i,
    },
    {
      label: "New connection",
      pattern: /\b(new connection|apply for connection)\b/i,
    },
    { label: "General complaint", pattern: /\b(complaint|issue|problem)\b/i },
  ];

  for (const rule of categoryRules) {
    if (rule.pattern.test(haystack)) {
      category = rule.label;
      break;
    }
  }

  const description = userLines.join(" ").trim();

  return {
    customerId,
    category,
    location,
    description,
    notes: "",
  };
}

function createDemoComplaintNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `DEMO-TNEB-${stamp}${rand}`;
}

function displayValue(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : NOT_PROVIDED;
}

/**
 * Local mock complaint submission from an edited review draft.
 * No network/database — demo only.
 */
export async function mockSubmitComplaintDraft(
  draft: ComplaintDraft,
): Promise<ComplaintRegistrationResponse> {
  await new Promise((resolve) => setTimeout(resolve, 700));

  return {
    success: true,
    complaint: {
      complaintNumber: createDemoComplaintNumber(),
      customerId: displayValue(draft.customerId),
      category: displayValue(draft.category),
      location: displayValue(draft.location),
      description: displayValue(draft.description),
      registeredAt: new Date().toISOString(),
      status: "Registered (demo)",
      nextSteps:
        "This is a DEMO registration only. No real TNEB / electricity-board complaint was filed. Keep this reference for the prototype walkthrough.",
    },
  };
}

/**
 * Local mock complaint submission from transcript messages.
 * Prefer mockSubmitComplaintDraft after the review screen edits.
 */
export async function mockSubmitComplaintFromTranscript(
  messages: ConversationMessage[],
  draftOverride?: Partial<ComplaintDraft>,
): Promise<ComplaintRegistrationResponse> {
  const extracted = extractComplaintFieldsFromTranscript(messages);
  return mockSubmitComplaintDraft({
    ...extracted,
    ...draftOverride,
  });
}

function escapePdfText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function formatReceiptDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function buildComplaintReceiptPdf(
  complaint: ComplaintRegistration,
): Blob {
  const lines = [
    "TNEB Power Assist",
    "Complaint Receipt (DEMO ONLY)",
    "",
    "Complaint registered! (demonstration)",
    "",
    `Complaint number (DEMO): ${complaint.complaintNumber}`,
    `Customer ID: ${complaint.customerId}`,
    `Complaint type: ${complaint.category}`,
    `Location: ${complaint.location}`,
    `Issue: ${complaint.description}`,
    `Date and time: ${formatReceiptDate(complaint.registeredAt)}`,
    `Status: ${complaint.status}`,
    "",
    "What's next?",
    complaint.nextSteps,
  ];

  const contentLines = lines.map((line, index) => {
    const y = 780 - index * 20;
    return `BT /F1 11 Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
  });

  const stream = contentLines.join("\n");
  const objects: string[] = [];

  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
  );
  objects.push(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
  );
  objects.push(
    `4 0 obj\n<< /Length ${utf8Length(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`,
  );
  objects.push(
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  );

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const object of objects) {
    offsets.push(utf8Length(pdf));
    pdf += object;
  }

  const xrefStart = utf8Length(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export function downloadComplaintReceiptPdf(
  complaint: ComplaintRegistration,
): void {
  const blob = buildComplaintReceiptPdf(complaint);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `tneb-complaint-${complaint.complaintNumber}.pdf`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function formatComplaintDateTime(iso: string): string {
  return formatReceiptDate(iso);
}
