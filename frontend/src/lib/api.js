import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API_BASE = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("acc_token");
  if (token) {
    cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 401) {
      // token invalid: clear and redirect to login (soft)
      localStorage.removeItem("acc_token");
      localStorage.removeItem("acc_user");
      if (!window.location.pathname.startsWith("/auth") && !window.location.pathname === "/") {
        window.location.href = "/auth";
      }
    }
    return Promise.reject(err);
  }
);

export const auth = {
  login: (email, password) => api.post("/auth/login", { email, password }),
  register: (email, password, name) => api.post("/auth/register", { email, password, name }),
  me: () => api.get("/auth/me"),
};

export const opportunities = {
  list: (params) => api.get("/opportunities", { params }),
  get: (id) => api.get(`/opportunities/${id}`),
  create: (data) => api.post("/opportunities", data),
  update: (id, data) => api.patch(`/opportunities/${id}`, data),
  remove: (id) => api.delete(`/opportunities/${id}`),
  analyze: (data) => api.post("/opportunities/analyze", data),
};

export const scanner = {
  quickScan: () => api.post("/scan/quick"),
  scan: (data) => api.post("/scan", data),
};

export const demos = {
  list: (opportunity_id) => api.get("/demos", { params: { opportunity_id } }),
  create: (opportunity_id, demo_type) => api.post("/demos", { opportunity_id, demo_type }),
  remove: (id) => api.delete(`/demos/${id}`),
};

export const outreach = {
  list: (params) => api.get("/outreach", { params }),
  create: (opportunity_id, tone) => api.post("/outreach", { opportunity_id, tone }),
  update: (id, data) => api.patch(`/outreach/${id}`, data),
};

export const payments = {
  list: () => api.get("/payments"),
  create: (data) => api.post("/payments", data),
  remove: (id) => api.delete(`/payments/${id}`),
};

export const settings = {
  get: () => api.get("/settings"),
  update: (data) => api.patch("/settings", data),
  telegramTest: () => api.post("/telegram/test"),
};

export const analytics = {
  summary: () => api.get("/analytics/summary"),
};
