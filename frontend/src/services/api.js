const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

export function getAuthToken() {
  return localStorage.getItem("docverify_token") || "";
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem("docverify_token", token);
  if (user) localStorage.setItem("docverify_user", JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem("docverify_token");
  localStorage.removeItem("docverify_user");
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem("docverify_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function authHeaders(extra = {}) {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...extra,
  };
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = authHeaders(
    isFormData ? options.headers || {} : { "Content-Type": "application/json", ...(options.headers || {}) }
  );

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearAuthSession();
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const msg =
      (typeof data === "object" && (data.error || data.detail)) ||
      `Request failed (${response.status})`;
    const err = new Error(msg);
    err.data = data;
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  // Auth
  login: (payload) =>
    request("/auth/login/", { method: "POST", body: JSON.stringify(payload) }),
  signup: (payload) =>
    request("/auth/signup/", { method: "POST", body: JSON.stringify(payload) }),
  logout: () =>
    request("/auth/logout/", { method: "POST" }).finally(() => clearAuthSession()),
  getMe: () => request("/auth/me/"),

  // Core Verification APIs
  healthCheck: () => request("/health/"),
  getSchemas: () => request("/schemas/"),
  createSchema: (payload) =>
    request("/schemas/", { method: "POST", body: JSON.stringify(payload) }),

  uploadComparison: (formData) =>
    request("/comparisons/upload/", { method: "POST", body: formData }),
  extractComparison: (id) =>
    request(`/comparisons/${id}/extract/`, { method: "POST" }),
  validateComparison: (id) =>
    request(`/comparisons/${id}/validate/`, { method: "POST" }),
  compareComparison: (id, payload = {}) =>
    request(`/comparisons/${id}/compare/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listComparisons: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/comparisons/${qs ? `?${qs}` : ""}`);
  },
  getComparisonDetail: (id) => request(`/comparisons/${id}/`),
  getComparisonResults: (id) => request(`/comparisons/${id}/results/`),
  reviewComparison: (id, payload) =>
    request(`/comparisons/${id}/review/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getComparisonAudit: (id) => request(`/comparisons/${id}/audit/`),
  getGlobalAudit: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/audit/${qs ? `?${qs}` : ""}`);
  },
  getAnalytics: () => request("/analytics/"),
  getSamples: () => request("/samples/"),
  loadSamplePair: (payload) =>
    request("/samples/load/", { method: "POST", body: JSON.stringify(payload) }),
};

export default api;