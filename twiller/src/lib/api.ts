"use client";

import axios from "axios";

// Empty by default: requests go to the same origin and Next.js proxies
// /api, /uploads and /socket.io to the backend (see next.config.ts).
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export const SOCKET_URL: string | undefined = API_URL || undefined;

const api = axios.create({
  baseURL: API_URL || undefined,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("twiller_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getApiError(err: any): string {
  return err?.response?.data?.error || err?.message || "Something went wrong";
}

export default api;
