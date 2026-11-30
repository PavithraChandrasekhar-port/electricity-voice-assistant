/**
 * Placeholder contract for a confirmed complaint registration response.
 * Wire this to the real complaint API later — success UI must only open
 * when `success: true` and a full complaint payload is present.
 */
export type ComplaintRegistration = {
  complaintNumber: string;
  customerId: string;
  category: string;
  /** ISO 8601 timestamp from the backend */
  registeredAt: string;
  status: string;
  nextSteps: string;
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

export function isComplaintRegistrationSuccess(
  response: ComplaintRegistrationResponse,
): response is ComplaintRegistrationSuccess {
  return (
    response.success === true &&
    typeof response.complaint?.complaintNumber === "string" &&
    response.complaint.complaintNumber.trim().length > 0 &&
    typeof response.complaint.customerId === "string" &&
    typeof response.complaint.category === "string" &&
    typeof response.complaint.registeredAt === "string" &&
    typeof response.complaint.status === "string" &&
    typeof response.complaint.nextSteps === "string"
  );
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
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/**
 * Builds a simple single-page PDF without third-party libraries.
 */
export function buildComplaintReceiptPdf(
  complaint: ComplaintRegistration,
): Blob {
  const lines = [
    "TNEB Power Assist",
    "Complaint Receipt",
    "",
    "Complaint registered!",
    "",
    `Complaint number: ${complaint.complaintNumber}`,
    `Customer ID: ${complaint.customerId}`,
    `Category: ${complaint.category}`,
    `Date and time: ${formatReceiptDate(complaint.registeredAt)}`,
    `Status: ${complaint.status}`,
    "",
    "Next steps:",
    complaint.nextSteps,
  ];

  const contentLines = lines.map((line, index) => {
    const y = 780 - index * 22;
    return `BT /F1 12 Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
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
