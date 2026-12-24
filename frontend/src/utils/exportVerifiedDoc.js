import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType } from "docx";
import { jsPDF } from "jspdf";

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

/**
 * Builds the reconciled Document B record:
 * - Shared attributes: corrected to match Document A (Reference)
 * - Document B-only attributes: preserved untouched
 */
function buildReconciledDocument(data) {
  const rows = data?.rows || data?.fields || data?.compared_fields || [];
  const skipped = data?.skipped_rows || data?.ignored_unique_fields || [];
  const entries = [];

  rows.forEach((row) => {
    const label = row.label || row.field_name || "Field";
    const refVal = row.doc_a_value ?? row.reference_value ?? "";
    const subVal = row.doc_b_value ?? row.submitted_value ?? "";
    const wasChanged =
      row.status === "MISMATCH" ||
      row.status === "DISCREPANCY" ||
      row.status === "REVIEW_REQUIRED" ||
      String(refVal).trim() !== String(subVal).trim();

    entries.push({
      label,
      finalValue: String(refVal || subVal || "—"),
      previousValue: String(subVal || "—"),
      note: wasChanged
        ? `Corrected from "${subVal}" to match Reference`
        : "Verified (Matched Reference)",
    });
  });

  // Preserve attributes that exist only in Document B untouched
  skipped.forEach((item) => {
    if (item.status === "SKIPPED_ONLY_IN_B" || item.doc_b_value) {
      const label = item.label || item.field_name || "Field";
      entries.push({
        label,
        finalValue: String(item.doc_b_value ?? "—"),
        previousValue: String(item.doc_b_value ?? "—"),
        note: "Retained (Document B Specific)",
      });
    }
  });

  return entries;
}

function getFileBase(data) {
  const rawId = data?.comparison_id || data?.id || "document";
  return `reconciled_${String(rawId).slice(0, 8)}`;
}

// 1. Word (.docx)
export async function downloadVerifiedDocx(data) {
  const entries = buildReconciledDocument(data);
  const compId = data?.comparison_id || data?.id || "N/A";
  const docName = data?.doc_b_filename || "Submitted Document";

  const tableRows = [
    new TableRow({
      children: ["Attribute", "Verified Value", "Audit Note"].map(
        (header) =>
          new TableCell({
            width: { size: 33, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({
                children: [new TextRun({ text: header, bold: true })],
              }),
            ],
          })
      ),
    }),
    ...entries.map(
      (item) =>
        new TableRow({
          children: [item.label, item.finalValue, item.note].map(
            (val) =>
              new TableCell({
                width: { size: 33, type: WidthType.PERCENTAGE },
                children: [new Paragraph(String(val))],
              })
          ),
        })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Verified & Reconciled Document",
                bold: true,
                size: 32,
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Target Document: ${docName}  |  Reference ID: ${compId}`,
                size: 20,
                color: "555555",
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${getFileBase(data)}.docx`);
}

// 2. PDF (.pdf)
export function downloadVerifiedPdf(data) {
  const entries = buildReconciledDocument(data);
  const compId = data?.comparison_id || data?.id || "N/A";
  const docName = data?.doc_b_filename || "Submitted Document";

  const pdf = new jsPDF();
  let y = 20;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.text("Verified & Reconciled Document", 14, y);
  y += 8;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(90);
  pdf.text(`Document: ${docName}`, 14, y);
  y += 6;
  pdf.text(`Verification ID: ${compId}`, 14, y);
  y += 10;

  pdf.setDrawColor(180);
  pdf.line(14, y, 196, y);
  y += 10;

  pdf.setTextColor(20);
  entries.forEach((item) => {
    if (y > 270) {
      pdf.addPage();
      y = 20;
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text(`${item.label}:`, 14, y);

    pdf.setFont("helvetica", "normal");
    pdf.text(`${item.finalValue}   (${item.note})`, 55, y);
    y += 9;
  });

  pdf.save(`${getFileBase(data)}.pdf`);
}

// 3. CSV (.csv)
export function downloadVerifiedCsv(data) {
  const entries = buildReconciledDocument(data);
  const header = ["Attribute", "Verified Value", "Previous Value", "Audit Note"];
  const lines = [
    header.join(","),
    ...entries.map((item) =>
      [item.label, item.finalValue, item.previousValue, item.note]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `${getFileBase(data)}.csv`);
}

// 4. Plain Text (.txt)
export function downloadVerifiedTxt(data) {
  const entries = buildReconciledDocument(data);
  const compId = data?.comparison_id || data?.id || "N/A";
  const docName = data?.doc_b_filename || "Submitted Document";

  const lines = [
    "VERIFIED & RECONCILED DOCUMENT",
    `Document: ${docName}`,
    `Verification ID: ${compId}`,
    "------------------------------------------------------------",
    ...entries.map((item) => `${item.label}: ${item.finalValue}  [${item.note}]`),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8;" });
  triggerDownload(blob, `${getFileBase(data)}.txt`);
}