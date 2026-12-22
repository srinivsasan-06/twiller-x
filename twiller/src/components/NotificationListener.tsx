"use client";

import React, { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export function NotificationListener() {
  const { token, user } = useAuth();
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const handler = async () => {
      if (!("Notification" in window)) return "unsupported";
      const result = await Notification.requestPermission();
      window.dispatchEvent(new CustomEvent("twiller:permission-result", { detail: result }));
      return result;
    };
    window.addEventListener("twiller:request-notification-permission", handler);
    return () => window.removeEventListener("twiller:request-notification-permission", handler);
  }, []);

  useEffect(() => {
    if (!token || !user) return;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ["polling", "websocket"] });
    const onBrowserNotify = (payload: any) => {
      if (seen.current.has(payload.notificationId)) return;
      seen.current.add(payload.notificationId);
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        const n = new Notification(payload.title, {
          body: payload.body,
          icon: payload.icon || "/favicon.ico",
          tag: payload.notificationId,
          data: { url: payload.link },
        });
        n.onclick = () => {
          window.focus();
          window.location.href = payload.link;
          n.close();
        };
      }
    };
    socket.on("browser:notify", onBrowserNotify);
    socket.on("notification:new", () => {
      window.dispatchEvent(new CustomEvent("twiller:notification-refresh"));
    });
    socket.on("message:new", () => {
      window.dispatchEvent(new CustomEvent("twiller:message-refresh"));
    });
    return () => {
      socket.off("browser:notify", onBrowserNotify);
      socket.disconnect();
    };
  }, [token, user]);

  return null;
}
