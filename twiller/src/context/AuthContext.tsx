"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { getApiError } from "@/lib/api";
import { setAppLanguage } from "@/lib/i18n";

export interface User {
  _id: string;
  username: string;
  displayName: string;
  avatar: string;
  coverImage?: string;
  email: string;
  phone?: string;
  bio?: string;
  location?: string;
  website?: string;
  verified?: boolean;
  language?: string;
  joinedDate?: string;
  privateAccount?: boolean;
}

export interface Usage {
  planKey: string;
  planName: string;
  limit: number;
  unlimited: boolean;
  used: number;
  remaining: number | null;
  resetsAtIST: string;
  istDate: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  usage: Usage | null;
  login: (identifier: string, password: string) => Promise<any>;
  verifyLoginOtp: (identifier: string, code: string) => Promise<void>;
  signup: (data: { email: string; username: string; displayName: string; password: string; phone?: string }) => Promise<any>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<User>;
  refreshUser: () => Promise<void>;
  refreshUsage: () => Promise<void>;
  setSession: (token: string, user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUsage = useCallback(async () => {
    try {
      const res = await api.get("/api/tweets/usage/me");
      setUsage(res.data);
    } catch {
      setUsage(null);
    }
  }, []);

  const setSession = useCallback((t: string, u: User) => {
    localStorage.setItem("twiller_token", t);
    localStorage.setItem("twiller-user", JSON.stringify(u));
    setToken(t);
    setUser(u);
  }, []);

  const refreshUser = useCallback(async () => {
    const t = localStorage.getItem("twiller_token");
    if (!t) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.get("/api/auth/me");
      setUser(res.data.user);
      setToken(t);
      localStorage.setItem("twiller-user", JSON.stringify(res.data.user));
      try {
        const lang = await api.get("/api/language/current");
        if (lang.data?.language) setAppLanguage(lang.data.language);
      } catch {}
      await refreshUsage();
    } catch {
      localStorage.removeItem("twiller_token");
      localStorage.removeItem("twiller-user");
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [refreshUsage]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, password: string) => {
    const res = await api.post("/api/auth/login", { identifier, password });
    if (res.data.token) setSession(res.data.token, res.data.user);
    return res.data;
  };

  const verifyLoginOtp = async (identifier: string, code: string) => {
    const res = await api.post("/api/auth/verify-login-otp", { identifier, code });
    setSession(res.data.token, res.data.user);
  };

  const signup = async (data: { email: string; username: string; displayName: string; password: string; phone?: string }) => {
    const res = await api.post("/api/auth/register", data);
    return login(data.email, data.password);
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {}
    localStorage.removeItem("twiller_token");
    localStorage.removeItem("twiller-user");
    setToken(null);
    setUser(null);
    setUsage(null);
  };

  const updateProfile = async (data: Partial<User>) => {
    const res = await api.patch("/api/auth/me", data);
    setUser(res.data.user);
    localStorage.setItem("twiller-user", JSON.stringify(res.data.user));
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, usage, login, verifyLoginOtp, signup, logout, updateProfile, refreshUser, refreshUsage, setSession }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export { getApiError };
