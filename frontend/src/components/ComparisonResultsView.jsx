import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import {
  downloadVerifiedDocx,
  downloadVerifiedCsv,
  downloadVerifiedTxt,
  downloadVerifiedPdf,
} from "../utils/exportVerifiedDoc";

export default function ComparisonResultsView(props) {
  const propPayload =
    props.results ||
    props.result ||
    props.data ||
    props.comparison ||
    props.record ||
    null;

  const urlId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("id")
      : null;
  const activeId =
    props.comparisonId ||
    props.id ||
    propPayload?.comparison_id ||
    propPayload?.id ||
    urlId;

  const [fetchedPayload, setFetchedPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (propPayload && (propPayload.rows || propPayload.compared_fields)) {
      return;
    }
    if (!activeId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    api
      .getComparisonResults(activeId)
      .then((res) => {
        if (!cancelled) setFetchedPayload(res);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err.message || "Unable to load comparison results.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeId, propPayload]);

  const payload =
    (propPayload && (propPayload.rows || propPayload.compared_fields)
      ? propPayload
      : null) ||
    fetchedPayload ||
    propPayload;

  const handleNewComparison = () => {
    if (typeof props.onReset === "function") {
      props.onReset();
    } else {
      window.location.href = "/";
    }
  };

  const summary = payload?.summary || {};
  const rows = payload?.rows || payload?.compared_fields || [];
  const skippedRows =
    payload?.skipped_rows || payload?.ignored_unique_fields || [];
  const commonFields = payload?.common_fields || summary.common_fields || [];
  const validationErrors = payload?.validation_errors || [];

  const matchPct =
    payload?.match_percentage ??
    summary.match_percentage ??
    summary.overall_similarity ??
    0;
  const overallStatus =
    payload?.verification_status || summary.overall_status || "COMPLETED";
  const isVerified = overallStatus === "VERIFIED";

  const handleApplyReferenceCorrections = async () => {
    if (!activeId) return;
    const mismatchedRows = rows.filter(
      (r) =>
        r.status === "MISMATCH" ||
        r.status === "DISCREPANCY" ||
        r.status === "REVIEW_REQUIRED"
    );
    if (mismatchedRows.length === 0) return;

    setSyncing(true);
    setError("");
    try {
      const corrections = mismatchedRows.map((r) => ({
        document: "B",
        field_name: r.field_name,
        updated_value: r.doc_a_value,
      }));

      await api.reviewComparison(activeId, {
        action: "correct",
        reviewer_id: "reference_sync",
        notes: "Updated submitted document fields to match reference document.",
        corrections,
      });

      const refreshed = await api.getComparisonResults(activeId);
      setFetchedPayload(refreshed);
    } catch (err) {
      setError(err.message || "Failed to apply reference corrections.");
    } finally {
      setSyncing(false);
    }
  };

  if (error) {
    return (
      <div style={styles.errorBanner}>
        <strong>Notice:</strong> {error}
      </div>
    );
  }

  if (loading || !payload) {
    return (
      <div style={styles.loadingState}>Preparing verification record...</div>
    );
  }

  const exportData = {
    ...payload,
    fields: rows,
    rows,
  };

  return (
    <div style={styles.pageWrapper}>
      <div style={styles.documentSheet}>
        {/* Classic Letterhead Header */}
        <div style={styles.letterhead}>
          <div>
            <div style={styles.eyebrow}>DOCUMENT VERIFICATION RECORD</div>
            <h1 style={styles.mainTitle}>Comparison &amp; Audit Summary</h1>
          </div>

          <div style={styles.headerActions}>
            <div
              style={{
                ...styles.stampBadge,
                color: isVerified ? "#1b4332" : "#7c2d12",
                borderColor: isVerified ? "#74c69d" : "#d97706",
                backgroundColor: isVerified ? "#f4faf6" : "#fffbf5",
              }}
            >
              {isVerified ? "VERIFIED" : "REVIEW REQUIRED"} &mdash; {matchPct}%
            </div>

            {!isVerified && rows.length > 0 && (
              <button
                type="button"
                onClick={handleApplyReferenceCorrections}
                disabled={syncing}
                style={styles.btnPrimary}
              >
                {syncing ? "Updating..." : "Apply Reference Values to Doc B"}
              </button>
            )}

            <button
              type="button"
              onClick={handleNewComparison}
              style={styles.btnGhost}
            >
              + New Comparison
            </button>
          </div>
        </div>

        {/* Document Metadata Grid */}
        <div style={styles.metaGrid}>
          <div style={styles.metaItem}>
            <span style={styles.metaLabel}>Reference Document</span>
            <span style={styles.metaValue}>
              {payload.doc_a_filename || "Document A"}
            </span>
          </div>
          <div style={styles.metaItem}>
            <span style={styles.metaLabel}>Submitted Document</span>
            <span style={styles.metaValue}>
              {payload.doc_b_filename || "Document B"}
            </span>
          </div>
          <div style={styles.metaItem}>
            <span style={styles.metaLabel}>Shared Attributes Evaluated</span>
            <span style={styles.metaValue}>
              {commonFields.length > 0
                ? commonFields
                    .map((f) => f.replace(/_/g, " "))
                    .join(", ")
                : "None"}
            </span>
          </div>
        </div>

        {/* Export Bar */}
        <div style={styles.exportStrip}>
          <span style={styles.exportPrompt}>Export Official Copy:</span>
          <div style={styles.exportButtons}>
            <button
              type="button"
              onClick={() => downloadVerifiedDocx(exportData)}
              style={styles.btnPrimary}
            >
              Word (.docx)
            </button>
            <button
              type="button"
              onClick={() => downloadVerifiedPdf(exportData)}
              style={styles.btnSecondary}
            >
              PDF (.pdf)
            </button>
            <button
              type="button"
              onClick={() => downloadVerifiedCsv(exportData)}
              style={styles.btnSecondary}
            >
              CSV (.csv)
            </button>
            <button
              type="button"
              onClick={() => downloadVerifiedTxt(exportData)}
              style={styles.btnSecondary}
            >
              Plain Text (.txt)
            </button>
          </div>
        </div>

        <hr style={styles.divider} />

        {/* Section 1: Shared Field Comparison Table */}
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <h2 style={styles.sectionTitle}>I. Shared Field Comparison</h2>
            <span style={styles.sectionCount}>
              {rows.length} {rows.length === 1 ? "Attribute" : "Attributes"}
            </span>
          </div>

          {rows.length === 0 ? (
            <div style={styles.emptyBox}>
              No overlapping attributes were found between the two documents.
            </div>
          ) : (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Attribute</th>
                    <th style={styles.th}>Reference Value</th>
                    <th style={styles.th}>Submitted Value</th>
                    <th style={{ ...styles.th, textAlign: "right" }}>
                      Similarity
                    </th>
                    <th style={{ ...styles.th, textAlign: "right" }}>
                      Assessment
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => {
                    const isMismatch =
                      row.status === "MISMATCH" ||
                      row.status === "DISCREPANCY" ||
                      row.status === "REVIEW_REQUIRED";
                    const score = row.similarity ?? row.similarity_score ?? 0;

                    return (
                      <tr key={row.field_name || idx} style={styles.tr}>
                        <td style={styles.tdLabel}>
                          {row.label || row.field_name}
                        </td>
                        <td style={styles.td}>{row.doc_a_value ?? "—"}</td>
                        <td
                          style={{
                            ...styles.td,
                            fontWeight: isMismatch ? 600 : 400,
                            color: isMismatch ? "#881337" : "#1c1917",
                          }}
                        >
                          {row.doc_b_value ?? "—"}
                        </td>
                        <td style={{ ...styles.td, textAlign: "right" }}>
                          {score}%
                        </td>
                        <td
                          style={{
                            ...styles.td,
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span
                            style={{
                              ...styles.inlineStatus,
                              color: isMismatch ? "#881337" : "#1b4332",
                              borderColor: isMismatch ? "#fecdd3" : "#bbf7d0",
                              backgroundColor: isMismatch
                                ? "#fff1f2"
                                : "#f4faf6",
                            }}
                          >
                            {isMismatch ? "Discrepancy" : "Matched"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 2: Unchanged Document-Specific Attributes */}
        {skippedRows.length > 0 && (
          <>
            <hr style={styles.divider} />
            <section style={styles.section}>
              <div style={styles.sectionHeader}>
                <h2 style={styles.sectionTitle}>
                  II. Unmodified Document-Specific Fields
                </h2>
                <span style={styles.sectionCount}>
                  {skippedRows.length} Retained
                </span>
              </div>
              <p style={styles.helperText}>
                The following attributes appear in only one document and were
                preserved without alteration:
              </p>

              <div style={styles.retainedList}>
                {skippedRows.map((item, idx) => (
                  <div
                    key={`${item.field_name}-${idx}`}
                    style={styles.retainedRow}
                  >
                    <div>
                      <span style={styles.retainedKey}>
                        {item.label || item.field_name}:
                      </span>{" "}
                      <span style={styles.retainedVal}>
                        {item.doc_a_value || item.doc_b_value}
                      </span>
                    </div>
                    <span style={styles.sourceTag}>
                      {item.status === "SKIPPED_ONLY_IN_A"
                        ? "Reference Only"
                        : "Submitted Only"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* Section 3: Validation Notes */}
        {validationErrors.length > 0 && (
          <>
            <hr style={styles.divider} />
            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>III. Audit Notes</h2>
              <ul style={styles.noticeList}>
                {validationErrors.map((err, i) => (
                  <li key={i} style={styles.noticeItem}>
                    {err.error_description}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  pageWrapper: {
    backgroundColor: "#f6f5f2",
    minHeight: "calc(100vh - 60px)",
    padding: "28px 20px 56px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
    color: "#1c1917",
  },
  documentSheet: {
    maxWidth: "920px",
    margin: "0 auto",
    backgroundColor: "#ffffff",
    border: "1px solid #dcd8d0",
    borderRadius: "4px",
    padding: "36px 40px",
    boxShadow: "0 2px 10px rgba(28, 25, 23, 0.04)",
  },
  letterhead: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    paddingBottom: "20px",
    borderBottom: "2px solid #1e293b",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    color: "#64748b",
    marginBottom: "6px",
  },
  mainTitle: {
    margin: 0,
    fontFamily: 'Georgia, "Times New Roman", Times, serif',
    fontSize: "24px",
    fontWeight: 700,
    color: "#0f172a",
    letterSpacing: "-0.01em",
  },
  headerActions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px",
  },
  stampBadge: {
    padding: "5px 12px",
    border: "1px solid",
    borderRadius: "3px",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    whiteSpace: "nowrap",
  },
  btnGhost: {
    padding: "6px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "3px",
    backgroundColor: "#ffffff",
    color: "#1e293b",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  },
  metaGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
    padding: "18px 0",
    borderBottom: "1px solid #e7e5e4",
  },
  metaItem: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  metaLabel: {
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: "#78716c",
  },
  metaValue: {
    fontSize: "13.5px",
    fontWeight: 500,
    color: "#1c1917",
    wordBreak: "break-word",
    textTransform: "capitalize",
  },
  exportStrip: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "14px 16px",
    marginTop: "18px",
    backgroundColor: "#faf9f6",
    border: "1px solid #e7e5e4",
    borderRadius: "3px",
  },
  exportPrompt: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#44403c",
    letterSpacing: "0.02em",
  },
  exportButtons: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  btnPrimary: {
    padding: "6px 14px",
    border: "1px solid #1e293b",
    borderRadius: "3px",
    backgroundColor: "#1e293b",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  },
  btnSecondary: {
    padding: "6px 14px",
    border: "1px solid #d6d3d1",
    borderRadius: "3px",
    backgroundColor: "#ffffff",
    color: "#292524",
    fontSize: "12px",
    fontWeight: 500,
    cursor: "pointer",
  },
  divider: {
    border: "none",
    borderTop: "1px solid #e7e5e4",
    margin: "24px 0",
  },
  section: {
    display: "flex",
    flexDirection: "column",
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: "14px",
  },
  sectionTitle: {
    margin: 0,
    fontFamily: 'Georgia, "Times New Roman", Times, serif',
    fontSize: "16px",
    fontWeight: 700,
    color: "#0f172a",
  },
  sectionCount: {
    fontSize: "12px",
    color: "#78716c",
    fontWeight: 500,
  },
  helperText: {
    margin: "0 0 12px",
    fontSize: "13px",
    color: "#57534e",
  },
  tableContainer: {
    border: "1px solid #d6d3d1",
    borderRadius: "3px",
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13.5px",
  },
  th: {
    textAlign: "left",
    padding: "10px 14px",
    backgroundColor: "#faf9f6",
    borderBottom: "1px solid #d6d3d1",
    fontSize: "11.5px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#44403c",
  },
  tr: {
    borderBottom: "1px solid #e7e5e4",
  },
  tdLabel: {
    padding: "12px 14px",
    fontWeight: 600,
    color: "#1c1917",
  },
  td: {
    padding: "12px 14px",
    color: "#292524",
  },
  inlineStatus: {
    display: "inline-block",
    padding: "2px 9px",
    border: "1px solid",
    borderRadius: "3px",
    fontSize: "11.5px",
    fontWeight: 600,
  },
  retainedList: {
    border: "1px solid #e7e5e4",
    borderRadius: "3px",
  },
  retainedRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 14px",
    borderBottom: "1px solid #f5f5f4",
    fontSize: "13px",
  },
  retainedKey: {
    fontWeight: 600,
    color: "#1c1917",
  },
  retainedVal: {
    color: "#44403c",
  },
  sourceTag: {
    fontSize: "11px",
    color: "#78716c",
    backgroundColor: "#f5f5f4",
    padding: "2px 8px",
    borderRadius: "3px",
    border: "1px solid #e7e5e4",
  },
  noticeList: {
    margin: "4px 0 0 18px",
    padding: 0,
    color: "#44403c",
    fontSize: "13px",
  },
  noticeItem: {
    marginBottom: "4px",
  },
  emptyBox: {
    padding: "16px",
    backgroundColor: "#faf9f6",
    border: "1px solid #e7e5e4",
    borderRadius: "3px",
    fontSize: "13px",
    color: "#57534e",
  },
  loadingState: {
    padding: "48px 20px",
    textAlign: "center",
    fontFamily: 'Georgia, "Times New Roman", serif',
    color: "#57534e",
    fontSize: "15px",
  },
  errorBanner: {
    maxWidth: "760px",
    margin: "24px auto",
    padding: "14px 18px",
    backgroundColor: "#fff1f2",
    border: "1px solid #fecdd3",
    borderRadius: "3px",
    color: "#881337",
    fontSize: "13px",
  },
};