const API_BASE_URL = "http://127.0.0.1:8000";

/**
 * Helper to retrieve stored JWT token
 */
export const getToken = () => localStorage.getItem("agri_token");

/**
 * Generic fetch wrapper with automatic JWT authorization header injection
 */
async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.headers || {})
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // If body is not FormData, default to JSON content-type
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  let data;
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorMsg = data?.detail || data?.message || "An unexpected error occurred.";
    throw new Error(errorMsg);
  }

  return data;
}

export const authAPI = {
  register: (userData) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify(userData)
    }),

  login: (credentials) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials)
    }),

  getMe: () => request("/auth/me")
};

export const predictionAPI = {
  predict: (formData) =>
    request("/predict", {
      method: "POST",
      body: formData
    })
};

export const historyAPI = {
  getAll: ({ search, crop, status, sort = "desc" } = {}) => {
    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (crop && crop !== "all") params.append("crop", crop);
    if (status && status !== "all") params.append("status", status);
    if (sort) params.append("sort", sort);

    const queryString = params.toString();
    return request(`/history${queryString ? `?${queryString}` : ""}`);
  },

  getById: (id) => request(`/history/${id}`),

  delete: (id) =>
    request(`/history/${id}`, {
      method: "DELETE"
    })
};

export const profileAPI = {
  getProfile: () => request("/profile"),

  updateProfile: (profileData) =>
    request("/profile", {
      method: "PUT",
      body: JSON.stringify(profileData)
    }),

  getStats: () => request("/stats")
};

export { API_BASE_URL };

export const translationAPI = {
  translateReport: (report, language) =>
    request("/translate-report", {
      method: "POST",
      body: JSON.stringify({
        report,
        language
      })
    })
};

export const sensorAPI = {
  getStatus: () => request('/sensor/status'),
  getLatest: () => request('/sensor/latest'),
  getSample: () => request('/sensor/sample'),
  getHistory: (limit = 50, mode = "live") =>
    request(`/sensor/history?limit=${limit}&mode=${encodeURIComponent(mode)}`),
  simulate: (plotId = null, scenario = "auto") =>
    request('/sensor/simulate', {
      method: "POST",
      body: JSON.stringify({ plot_id: plotId, scenario })
    }),
  getPlotLatest: (plotId, modeOverride = null) => {
    const qs = modeOverride ? `?mode_override=${encodeURIComponent(modeOverride)}` : "";
    return request(`/sensor/plots/${plotId}/latest${qs}`);
  },
  getPlotHistory: (plotId, limit = 50, mode = "all") =>
    request(`/sensor/plots/${plotId}/history?limit=${limit}&mode=${encodeURIComponent(mode)}`)
};

export const farmsAPI = {
  list: () => request('/farms'),
  create: (farmData) =>
    request('/farms', { method: "POST", body: JSON.stringify(farmData) }),
  update: (farmId, farmData) =>
    request(`/farms/${farmId}`, { method: "PUT", body: JSON.stringify(farmData) }),
  delete: (farmId) =>
    request(`/farms/${farmId}`, { method: "DELETE" }),
  listAllPlots: () => request('/farms/plots/all'),
  createPlot: (farmId, plotData) =>
    request(`/farms/${farmId}/plots`, { method: "POST", body: JSON.stringify(plotData) }),
  updatePlot: (plotId, plotData) =>
    request(`/farms/plots/${plotId}`, { method: "PUT", body: JSON.stringify(plotData) }),
  deletePlot: (plotId) =>
    request(`/farms/plots/${plotId}`, { method: "DELETE" }),
  getDashboardSummary: () => request('/farms/dashboard/summary')
};

export const irrigationAPI = {
  getRules: () => request('/irrigation/rules'),
  createRule: (ruleData) =>
    request('/irrigation/rules', { method: "POST", body: JSON.stringify(ruleData) }),
  updateRule: (ruleId, ruleData) =>
    request(`/irrigation/rules/${ruleId}`, { method: "PUT", body: JSON.stringify(ruleData) }),
  deleteRule: (ruleId) =>
    request(`/irrigation/rules/${ruleId}`, { method: "DELETE" }),
  resetDefaults: () =>
    request('/irrigation/rules/reset', { method: "POST" }),
  evaluatePlot: (plotId, payload = { source_mode: "simulated" }) =>
    request(`/irrigation/evaluate/${plotId}`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getRecommendations: (plotId = null, limit = 30) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (plotId) params.append("plot_id", String(plotId));
    return request(`/irrigation/recommendations?${params.toString()}`);
  }
};

export const alertsAPI = {
  list: ({ plotId = null, acknowledged = null, limit = 50 } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (plotId) params.append("plot_id", String(plotId));
    if (acknowledged !== null && acknowledged !== undefined) {
      params.append("acknowledged", String(acknowledged));
    }
    return request(`/alerts?${params.toString()}`);
  },
  acknowledge: (alertId) =>
    request(`/alerts/${alertId}/acknowledge`, { method: "POST" })
};

export const reportsAPI = {
  getSummary: ({ farmId = null, plotId = null, startDate = null, endDate = null } = {}) => {
    const params = new URLSearchParams();
    if (farmId) params.append("farm_id", String(farmId));
    if (plotId) params.append("plot_id", String(plotId));
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    const qs = params.toString();
    return request(`/reports/summary${qs ? `?${qs}` : ""}`);
  },
  downloadCSV: async ({ farmId = null, plotId = null, startDate = null, endDate = null } = {}) => {
    const params = new URLSearchParams();
    if (farmId) params.append("farm_id", String(farmId));
    if (plotId) params.append("plot_id", String(plotId));
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    const qs = params.toString();
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/reports/export${qs ? `?${qs}` : ""}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      throw new Error("Failed to export CSV report.");
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "crop_irrigation_report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }
};
