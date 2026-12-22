"use client";

import React from "react";
import { io } from "socket.io-client";
import { Send } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { Avatar, Spinner, PrimaryButton, ErrorBanner } from "@/components/ui/TwUI";
import api, { SOCKET_URL, getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function MessagesPage() {
  const { user, token } = useAuth();
  const [convs, setConvs] = React.useState<any[]>([]);
  const [active, setActive] = React.useState<any>(null);
  const [messages, setMessages] = React.useState<any[]>([]);
  const [text, setText] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [recipient, setRecipient] = React.useState("");
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    api.get("/api/messages/conversations").then((r) => setConvs(r.data.items || [])).finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    if (!active) return;
    api.get(`/api/messages/${active.conversationId}`).then((r) => setMessages(r.data.items)).catch((e) => setError(getApiError(e)));
  }, [active]);

  React.useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  React.useEffect(() => {
    if (!token) return;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ["polling", "websocket"] });
    socket.on("message:new", (m: any) => {
      if (active && (m.conversationId === active.conversationId)) setMessages((prev) => [...prev, m]);
      else api.get("/api/messages/conversations").then((r) => setConvs(r.data.items || [])).catch(() => {});
    });
    return () => { socket.disconnect(); };
  }, [token, active]);

  const send = async () => {
    if (!text.trim() || !active) return;
    setError("");
    try {
      const r = await api.post("/api/messages", { recipientId: active.participant._id, text });
      setMessages((prev) => [...prev, r.data.message]);
      setText("");
    } catch (e) { setError(getApiError(e)); }
  };

  const startNew = async () => {
    if (!recipient.trim()) return;
    setError("");
    try {
      const u = (await api.get("/api/users/search", { params: { q: recipient } })).data.users?.[0];
      if (!u) return setError("User not found");
      const r = await api.post("/api/messages", { recipientId: u._id, text: "Hi!" });
      const conv = { conversationId: r.data.message.conversationId, participant: u, unread: 0 };
      setActive(conv);
      setConvs((prev) => [conv, ...prev.filter((c) => c.conversationId !== conv.conversationId)]);
      setRecipient("");
    } catch (e) { setError(getApiError(e)); }
  };

  return (
    <AppShell right={false} header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">Messages</h1></div>}>
      <div className="flex h-[calc(100vh-106px)]">
        <div className={`w-full sm:w-[280px] border-r border-[#2F3336] overflow-y-auto tw-scroll ${active ? "hidden sm:block" : "block"}`}>
          <div className="p-3 flex gap-2">
            <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="New message @user" className="flex-1 h-9 rounded-full bg-[#16181C] border border-[#2F3336] px-3 text-sm outline-none focus:border-[#1D9BF0]" />
            <button onClick={startNew} className="h-9 w-9 rounded-full bg-[#1D9BF0] text-white flex items-center justify-center"><Send className="h-4 w-4" /></button>
          </div>
          {loading ? <div className="py-10 flex justify-center"><Spinner size={24} /></div> :
            convs.map((c) => (
              <button key={c.conversationId} onClick={() => setActive(c)} className={`w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-[#181818] ${active?.conversationId === c.conversationId ? "bg-[#181818]" : ""}`}>
                <Avatar src={c.participant.avatar} name={c.participant.displayName} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{c.participant.displayName}</div>
                  <div className="text-xs text-[#71767B] truncate">{c.lastMessage?.text}</div>
                </div>
                {c.unread > 0 && <span className="h-5 min-w-5 rounded-full bg-[#1D9BF0] text-[10px] text-white flex items-center justify-center px-1">{c.unread}</span>}
              </button>
            ))}
        </div>
        <div className={`flex-1 flex flex-col ${active ? "flex" : "hidden sm:flex"}`}>
          {!active ? <div className="flex-1 flex items-center justify-center text-[#71767B]">Select a conversation</div> : (
            <>
              <div className="px-4 py-3 border-b border-[#2F3336] flex items-center gap-3">
                <button className="sm:hidden" onClick={() => setActive(null)}>←</button>
                <Avatar src={active.participant.avatar} name={active.participant.displayName} size={32} />
                <span className="font-bold">@{active.participant.username}</span>
              </div>
              <div className="flex-1 overflow-y-auto tw-scroll p-4 space-y-2">
                <ErrorBanner message={error} />
                {messages.map((m) => {
                  const mine = m.sender === user?._id || m.sender?._id === user?._id;
                  return (
                    <div key={m._id} className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-[15px] ${mine ? "bg-[#1D9BF0] text-white ml-auto" : "bg-[#16181C] mr-auto"}`}>{m.text}</div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <div className="p-3 border-t border-[#2F3336] flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Start a new message" className="flex-1 h-11 rounded-full bg-[#16181C] border border-[#2F3336] px-4 text-sm outline-none focus:border-[#1D9BF0]" />
                <PrimaryButton onClick={send} disabled={!text.trim()}>Send</PrimaryButton>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
