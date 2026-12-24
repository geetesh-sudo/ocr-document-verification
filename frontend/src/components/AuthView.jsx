import React, { useState } from "react";
import { api, setAuthSession } from "../services/api";

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    setServerError("");
  };

  const validateClient = () => {
    const errs = {};
    if (mode === "signup") {
      if (!form.full_name.trim() || form.full_name.trim().length < 2) {
        errs.full_name = "Enter your full name (at least 2 characters).";
      }
      if (!/^[a-z0-9_]{3,}$/.test(form.username.trim().toLowerCase())) {
        errs.username = "Minimum 3 characters (lowercase letters, numbers, underscores).";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errs.email = "Enter a valid email address.";
      }
      if (form.password.length < 8) {
        errs.password = "Password must be at least 8 characters.";
      }
      if (form.password !== form.confirm_password) {
        errs.confirm_password = "Passwords do not match.";
      }
    } else {
      if (!form.username.trim()) {
        errs.username = "Enter your username or email.";
      }
      if (!form.password) {
        errs.password = "Enter your password.";
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateClient()) return;

    setSubmitting(true);
    setServerError("");

    try {
      const data =
        mode === "signup"
          ? await api.signup({
              full_name: form.full_name.trim(),
              username: form.username.trim().toLowerCase(),
              email: form.email.trim().toLowerCase(),
              password: form.password,
              confirm_password: form.confirm_password,
            })
          : await api.login({
              username: form.username.trim(),
              password: form.password,
            });

      setAuthSession(data.token, data.user);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      if (err.data?.field_errors) {
        setFieldErrors(err.data.field_errors);
      }
      setServerError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.eyebrow}>DOCUMENT VERIFICATION PORTAL</div>
          <h1 style={styles.title}>
            {mode === "login" ? "Authorized Sign In" : "Create Verifier Account"}
          </h1>
          <p style={styles.subtitle}>
            {mode === "login"
              ? "Sign in to upload, validate, and reconcile official documents."
              : "Register an account with validated credentials to access verification tools."}
          </p>
        </div>

        <div style={styles.tabBar}>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setFieldErrors({});
              setServerError("");
            }}
            style={mode === "login" ? styles.tabActive : styles.tab}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setFieldErrors({});
              setServerError("");
            }}
            style={mode === "signup" ? styles.tabActive : styles.tab}
          >
            Sign Up
          </button>
        </div>

        {serverError && <div style={styles.alert}>{serverError}</div>}

        <form onSubmit={handleSubmit} style={styles.form} noValidate>
          {mode === "signup" && (
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
                placeholder="e.g., Rohan Verma"
                style={styles.input}
              />
              {fieldErrors.full_name && (
                <span style={styles.errText}>{fieldErrors.full_name}</span>
              )}
            </div>
          )}

          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              {mode === "login" ? "Username or Email" : "Username"}
            </label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => updateField("username", e.target.value)}
              placeholder={mode === "login" ? "username or name@domain.com" : "rohan_verma"}
              style={styles.input}
            />
            {fieldErrors.username && (
              <span style={styles.errText}>{fieldErrors.username}</span>
            )}
          </div>

          {mode === "signup" && (
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="name@example.com"
                style={styles.input}
              />
              {fieldErrors.email && (
                <span style={styles.errText}>{fieldErrors.email}</span>
              )}
            </div>
          )}

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              placeholder="Minimum 8 characters"
              style={styles.input}
            />
            {fieldErrors.password && (
              <span style={styles.errText}>{fieldErrors.password}</span>
            )}
          </div>

          {mode === "signup" && (
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Confirm Password</label>
              <input
                type="password"
                value={form.confirm_password}
                onChange={(e) => updateField("confirm_password", e.target.value)}
                placeholder="Re-enter password"
                style={styles.input}
              />
              {fieldErrors.confirm_password && (
                <span style={styles.errText}>{fieldErrors.confirm_password}</span>
              )}
            </div>
          )}

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting
              ? "Verifying..."
              : mode === "login"
              ? "Sign In to Workspace"
              : "Register & Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f6f5f2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: "#1c1917",
  },
  card: {
    width: "100%",
    maxWidth: "440px",
    backgroundColor: "#ffffff",
    border: "1px solid #dcd8d0",
    borderRadius: "4px",
    padding: "32px 36px",
    boxShadow: "0 2px 10px rgba(28, 25, 23, 0.05)",
  },
  header: {
    borderBottom: "2px solid #1e293b",
    paddingBottom: "16px",
    marginBottom: "20px",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    color: "#64748b",
    marginBottom: "6px",
  },
  title: {
    margin: 0,
    fontFamily: 'Georgia, "Times New Roman", Times, serif',
    fontSize: "22px",
    color: "#0f172a",
  },
  subtitle: {
    margin: "6px 0 0",
    fontSize: "13px",
    color: "#57534e",
  },
  tabBar: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    border: "1px solid #d6d3d1",
    borderRadius: "3px",
    marginBottom: "18px",
    overflow: "hidden",
  },
  tab: {
    padding: "8px",
    border: "none",
    backgroundColor: "#faf9f6",
    color: "#57534e",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
  tabActive: {
    padding: "8px",
    border: "none",
    backgroundColor: "#1e293b",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
  alert: {
    padding: "10px 12px",
    marginBottom: "14px",
    backgroundColor: "#fff1f2",
    border: "1px solid #fecdd3",
    borderRadius: "3px",
    color: "#881337",
    fontSize: "12.5px",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },
  label: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#292524",
  },
  input: {
    padding: "9px 11px",
    border: "1px solid #cbd5e1",
    borderRadius: "3px",
    fontSize: "13.5px",
    color: "#0f172a",
    outline: "none",
  },
  errText: {
    fontSize: "11.5px",
    color: "#991b1b",
  },
  submitBtn: {
    marginTop: "6px",
    padding: "10px 16px",
    border: "1px solid #1e293b",
    borderRadius: "3px",
    backgroundColor: "#1e293b",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
};