import React, { useEffect, useState } from "react";
import AuthView from "./components/AuthView";
import ComparisonResultsView from "./components/ComparisonResultsView";
import { api, clearAuthSession, getAuthToken, getStoredUser } from "./services/api";

export default function App() {
  const [user, setUser] = useState(() => (getAuthToken() ? getStoredUser() : null));
  const [docA, setDocA] = useState(null);
  const [docB, setDocB] = useState(null);
  const [schemas, setSchemas] = useState([]);
  const [schemaSlug, setSchemaSlug] = useState("identity_profile");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [activeResults, setActiveResults] = useState(null);

  const urlParams =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const queryId = urlParams ? urlParams.get("id") : null;

  useEffect(() => {
    if (!user) return;
    api
      .getSchemas()
      .then((res) => {
        const list = res.schemas || [];
        setSchemas(list);
        if (list.length > 0 && !list.some((s) => s.slug === schemaSlug)) {
          setSchemaSlug(list[0].slug);
        }
      })
      .catch(() => {});
  }, [user]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      clearAuthSession();
    }
    setUser(null);
    setActiveResults(null);
  };

  const handleRunComparison = async (e) => {
    e.preventDefault();
    if (!docA || !docB) {
      setError("Please select both the Reference Document and Submitted Document.");
      return;
    }

    setProcessing(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("document_a", docA);
      formData.append("document_b", docB);
      formData.append("schema_slug", schemaSlug);
      formData.append("actor", user.username);

      const uploaded = await api.uploadComparison(formData);
      await api.extractComparison(uploaded.id);
      await api.validateComparison(uploaded.id);
      await api.compareComparison(uploaded.id);

      const finalResults = await api.getComparisonResults(uploaded.id);
      window.history.pushState({}, "", `/compare?id=${uploaded.id}`);
      setActiveResults(finalResults);
    } catch (err) {
      setError(err.message || "Document verification failed.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReset = () => {
    window.history.pushState({}, "", "/");
    setActiveResults(null);
    setDocA(null);
    setDocB(null);
    setError("");
  };

  if (!user) {
    return <AuthView onAuthenticated={(u) => setUser(u)} />;
  }

  return (
    <div style={styles.shell}>
      {/* Clean Classic Top Bar (No technical engine/DB badges) */}
      <header style={styles.navbar}>
        <div style={styles.brandGroup} onClick={handleReset}>
          <span style={styles.brandTitle}>Document Verification</span>
        </div>

        <div style={styles.userGroup}>
          <span style={styles.userName}>{user.full_name || user.username}</span>
          <button type="button" onClick={handleLogout} style={styles.signOutBtn}>
            Sign Out
          </button>
        </div>
      </header>

      {/* Route: Results View or Upload View */}
      {activeResults || queryId ? (
        <ComparisonResultsView
          results={activeResults}
          comparisonId={queryId}
          onReset={handleReset}
        />
      ) : (
        <main style={styles.main}>
          <div style={styles.uploadSheet}>
            <div style={styles.sheetHeader}>
              <div style={styles.eyebrow}>NEW VERIFICATION</div>
              <h1 style={styles.sheetTitle}>Compare &amp; Validate Documents</h1>
              <p style={styles.sheetSubtitle}>
                Upload a reference document and a submitted document to verify shared attributes.
              </p>
            </div>

            {error && <div style={styles.errorBox}>{error}</div>}

            <form onSubmit={handleRunComparison} style={styles.form}>
              <div style={styles.fieldRow}>
                <label style={styles.label}>Document Profile</label>
                <select
                  value={schemaSlug}
                  onChange={(e) => setSchemaSlug(e.target.value)}
                  style={styles.select}
                >
                  {schemas.length > 0 ? (
                    schemas.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name}
                      </option>
                    ))
                  ) : (
                    <option value="identity_profile">Identity / Personal Profile</option>
                  )}
                </select>
              </div>

              <div style={styles.uploadGrid}>
                <div style={styles.fileBox}>
                  <label style={styles.label}>1. Reference Document (Authoritative)</label>
                  <input
                    type="file"
                    onChange={(e) => setDocA(e.target.files?.[0] || null)}
                    style={styles.fileInput}
                  />
                  {docA && <span style={styles.fileName}>{docA.name}</span>}
                </div>

                <div style={styles.fileBox}>
                  <label style={styles.label}>2. Submitted Document (To Verify)</label>
                  <input
                    type="file"
                    onChange={(e) => setDocB(e.target.files?.[0] || null)}
                    style={styles.fileInput}
                  />
                  {docB && <span style={styles.fileName}>{docB.name}</span>}
                </div>
              </div>

              <button type="submit" disabled={processing} style={styles.primaryBtn}>
                {processing ? "Extracting & Verifying..." : "Verify Documents"}
              </button>
            </form>
          </div>
        </main>
      )}
    </div>
  );
}

const styles = {
  shell: {
    minHeight: "100vh",
    backgroundColor: "#f6f5f2",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: "#1c1917",
  },
  navbar: {
    height: "58px",
    backgroundColor: "#ffffff",
    borderBottom: "1px solid #dcd8d0",
    padding: "0 28px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandGroup: {
    cursor: "pointer",
  },
  brandTitle: {
    fontFamily: 'Georgia, "Times New Roman", Times, serif',
    fontSize: "18px",
    fontWeight: 700,
    color: "#0f172a",
  },
  userGroup: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  userName: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#44403c",
  },
  signOutBtn: {
    padding: "5px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "3px",
    backgroundColor: "#ffffff",
    color: "#1e293b",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  },
  main: {
    padding: "36px 20px",
  },
  uploadSheet: {
    maxWidth: "760px",
    margin: "0 auto",
    backgroundColor: "#ffffff",
    border: "1px solid #dcd8d0",
    borderRadius: "4px",
    padding: "32px 36px",
    boxShadow: "0 2px 10px rgba(28, 25, 23, 0.04)",
  },
  sheetHeader: {
    borderBottom: "2px solid #1e293b",
    paddingBottom: "16px",
    marginBottom: "22px",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    color: "#64748b",
    marginBottom: "6px",
  },
  sheetTitle: {
    margin: 0,
    fontFamily: 'Georgia, "Times New Roman", Times, serif',
    fontSize: "22px",
    color: "#0f172a",
  },
  sheetSubtitle: {
    margin: "6px 0 0",
    fontSize: "13px",
    color: "#57534e",
  },
  errorBox: {
    padding: "10px 14px",
    marginBottom: "16px",
    backgroundColor: "#fff1f2",
    border: "1px solid #fecdd3",
    borderRadius: "3px",
    color: "#881337",
    fontSize: "13px",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },
  fieldRow: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  uploadGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "16px",
  },
  fileBox: {
    padding: "16px",
    backgroundColor: "#faf9f6",
    border: "1px dashed #cbd5e1",
    borderRadius: "3px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  label: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#292524",
  },
  select: {
    padding: "9px 11px",
    border: "1px solid #cbd5e1",
    borderRadius: "3px",
    fontSize: "13.5px",
    backgroundColor: "#ffffff",
  },
  fileInput: {
    fontSize: "12.5px",
  },
  fileName: {
    fontSize: "12px",
    color: "#1b4332",
    fontWeight: 500,
  },
  primaryBtn: {
    padding: "10px 18px",
    border: "1px solid #1e293b",
    borderRadius: "3px",
    backgroundColor: "#1e293b",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    alignSelf: "flex-start",
  },
};