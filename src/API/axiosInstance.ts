import axios from "axios";
import type { InternalAxiosRequestConfig, AxiosError } from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

// Flag to prevent multiple logout calls
let logoutInProgress = false;

// Helper to check if token is valid
const isTokenValid = (token: string | null): boolean => {
  if (!token) return false;

  try {
    const tokenParts = token.split(".");
    if (tokenParts.length !== 3) return false;

    const payload = JSON.parse(atob(tokenParts[1]));
    return payload.exp * 1000 >= Date.now();
  } catch {
    return false;
  }
};

export const hardLogout = (redirectImmediately = true) => {
  if (logoutInProgress) return;
  logoutInProgress = true;

  try {
    // Clear localStorage
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    // Clear sessionStorage if needed
    sessionStorage.clear();
  } catch (error) {
    console.error("Logout error:", error);
  } finally {
    if (redirectImmediately && typeof window !== "undefined") {
      // Don't check current path, just redirect
      setTimeout(() => {
        window.location.href = "/login";
        logoutInProgress = false;
      }, 100);
    } else {
      logoutInProgress = false;
    }
  }
};

// Request interceptor
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem("token");

    if (token && isTokenValid(token)) {
      (config.headers as any).Authorization = `Bearer ${token}`;
    } else if (token) {
      // Token exists but is invalid, logout
      hardLogout();
      return Promise.reject(new Error("Token expired"));
    }

    const method = (config.method || "get").toLowerCase();
    const hasBody = ["post", "put", "patch", "delete"].includes(method);
    const isFormData =
      typeof FormData !== "undefined" && config.data instanceof FormData;

    if (hasBody && config.data !== undefined && !isFormData) {
      (config.headers as any)["Content-Type"] = "application/json";
    } else if (isFormData) {
      if ((config.headers as any)["Content-Type"]) {
        delete (config.headers as any)["Content-Type"];
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (err: AxiosError<any>) => {
    const status = err?.response?.status;
    const config = err.config;

    // Handle 401/403 errors
    if (status === 401 || status === 403) {
      // Skip for auth endpoints to avoid infinite loops
      const isAuthRequest =
        config?.url?.includes("/auth/") ||
        config?.url?.includes("/login") ||
        config?.url?.includes("/register");

      if (!isAuthRequest) {
        hardLogout();
      }
    }

    // Handle network errors
    if (!err.response) {
      console.error("Network error:", err.message);
    }

    return Promise.reject(err);
  }
);

export default api;
