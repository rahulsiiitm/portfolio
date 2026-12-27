"use client";

import { useRef, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useChat } from "@ai-sdk/react";
import { TextStreamChatTransport, type UIMessage } from "ai";
import { ArrowRight, ChevronDown, RotateCcw, X } from "lucide-react";
import MessageBubble from "@/app/components/Chatbot/MessageBubble";
import { sfx } from "./sound";
import localFont from "next/font/local";
import Image from "next/image";

const ammonite = localFont({ src: "../../fonts/Ammonite.otf", variable: "--font-ammonite" });
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const SESSION_STORAGE_KEY = "zero_chat_session";
const MAX_INPUT_CHARS = 4000;
const SESSION_TIMEOUT_MS = 12_000;
const HISTORY_TIMEOUT_MS = 8_000;
const OFFLINE_MESSAGE = "I can't reach my server right now. Give it a minute, then try again.";
const SEND_FAILED_MESSAGE = "That message didn't go through. Please send it again.";

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = SESSION_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

const INITIAL_MESSAGES: UIMessage[] = [
  {
    id: "1",
    role: "assistant",
    parts: [{ type: "text", text: "Hey - I'm Zero, Rahul's AI assistant. Ask me about Rahul, his projects, experience, or technical skills." }],
  },
];

type ChatSession = {
  id: string;
  token: string;
  expiresAt: number;
};

function readStoredSession(): ChatSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<ChatSession>;
    if (parsed.id && parsed.token && parsed.expiresAt && Date.now() < parsed.expiresAt) {
      return parsed as ChatSession;
    }
  } catch {
    // Storage can be unavailable in privacy modes. Chat should still work in memory.
  }
  return null;
}

function storeSession(session: ChatSession) {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // A valid backend session does not depend on browser persistence.
  }
}

function clearStoredSession() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem("zero_chat_session_id");
  } catch {
    // Ignore unavailable browser storage.
  }
}

async function createSession(baseUrl: string): Promise<ChatSession> {
  const response = await fetchWithTimeout(`${baseUrl}/api/chat/session`, { method: "POST" });
  if (!response.ok) throw new Error("Zero could not start a secure chat session.");
  const data = await response.json() as {
    session_id?: string;
    session_token?: string;
    expires_at?: number;
  };
  if (!data.session_id || !data.session_token) throw new Error("The chat session response was invalid.");
  const session = {
    id: data.session_id,
    token: data.session_token,
    expiresAt: data.expires_at ? data.expires_at * 1000 : Date.now() + SESSION_TTL_MS,
  };
  storeSession(session);
  return session;
}

async function getOrCreateSession(baseUrl: string): Promise<ChatSession> {
  const storedSession = readStoredSession();
  if (storedSession) return storedSession;

  clearStoredSession();
  return createSession(baseUrl);
}

function serializeChatHistory(messages: UIMessage[]) {
  return messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .map((message) => ({
      role: message.role,
      content: message.parts
        .filter((part) => part.type === "text")
        .map((part) => ("text" in part && typeof part.text === "string" ? part.text : ""))
        .filter(Boolean)
        .join("\n")
        .trim(),
    }))
    .filter((message) => message.content.length > 0)
    .slice(-10);
}

// Web lines run out from the middle of the mask at (71, 75), the same spot the CSS puts the mask.
const WEB_PATHS = (() => {
  const [x, y, spokes] = [71, 75, 18];
  const step = (Math.PI * 2) / spokes;
  const at = (radius: number, angle: number) => `${(x + radius * Math.cos(angle)).toFixed(1)} ${(y + radius * Math.sin(angle)).toFixed(1)}`;
  const lines = Array.from({ length: spokes }, (_, i) => `M${x} ${y}L${at(720, i * step)}`);
  const rings = Array.from({ length: 19 }, (_, ring) => {
    const radius = 66 + ring * 34;
    return Array.from({ length: spokes }, (_, i) => `${i ? "" : `M${at(radius, 0)}`}Q${at(radius * 0.9, (i + 0.5) * step)} ${at(radius, (i + 1) * step)}`).join("");
  });
  return [...lines, ...rings].join("");
})();

// Comic "spider-sense" squiggles that fan out around the mask while Zero is thinking.
const SENSE_PATHS = Array.from({ length: 7 }, (_, i) => {
  const angle = (-170 + i * 26.6) * (Math.PI / 180);
  return [60, 65, 70, 75].map((radius, k) => {
    const side = k % 2 ? 3.5 : -3.5;
    return `${k ? "L" : "M"}${(80 + radius * Math.cos(angle) - side * Math.sin(angle)).toFixed(1)} ${(80 + radius * Math.sin(angle) + side * Math.cos(angle)).toFixed(1)}`;
  }).join("");
});

const STATUS_TEXT = {
  online: "Your friendly AI assistant",
  checking: "Waking up...",
  offline: "Offline right now",
};

function messageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { type: "text"; text: string }).text)
    .join("")
    .trim();
}

export default function ChatWindow({
  isOpen,
  onClose,
  onReachable,
  serverState,
}: {
  isOpen: boolean;
  onClose: () => void;
  onReachable: () => void;
  serverState: "checking" | "online" | "offline";
}) {
  const [input, setInput] = useState("");
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [sessionId, setSessionId] = useState<string>("");
  const [sessionToken, setSessionToken] = useState<string>("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [chatError, setChatError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const conversationTouched = useRef(false);

  const backendUrl = process.env.NEXT_PUBLIC_CHAT_API_URL || "http://localhost:8000/api/chat";
  const baseUrl = backendUrl.replace(/\/api\/chat\/?$/, "");

  const transport = useMemo(
    () => new TextStreamChatTransport({
      api: backendUrl,
      prepareSendMessagesRequest: ({ messages: outgoingMessages, body, headers }) => ({
        body: { ...body, messages: serializeChatHistory(outgoingMessages) },
        headers,
      }),
    }),
    [backendUrl],
  );
  const { messages, sendMessage, status, setMessages, error: sdkError } = useChat({
    transport,
    messages: INITIAL_MESSAGES,
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;

    let lastH = 0;
    const handleResize = () => {
      if (window.innerWidth < 640) {
        const currentH = window.visualViewport!.height;
        if (Math.abs(lastH - currentH) > 15) {
          lastH = currentH;
          setViewportHeight(currentH);
        }
      } else {
        setViewportHeight(null);
      }
    };

    handleResize();
    window.visualViewport.addEventListener("resize", handleResize);
    return () => window.visualViewport?.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    let active = true;
    let sessionReady = false;
    const initialize = async () => {
      setHistoryLoading(true);
      setChatError("");
      try {
        let session = await getOrCreateSession(baseUrl);
        if (!active) return;
        setSessionId(session.id);
        setSessionToken(session.token);
        sessionReady = true;
        setHistoryLoading(false);

        let response = await fetchWithTimeout(`${baseUrl}/api/chat/history/${session.id}`, {
          headers: { "X-Session-Token": session.token },
        }, HISTORY_TIMEOUT_MS);

        // The backend may invalidate a session before its client-side TTL expires.
        // Rotate it once instead of leaving the input bound to unusable credentials.
        if ([401, 403, 404].includes(response.status)) {
          clearStoredSession();
          session = await createSession(baseUrl);
          if (!active) return;
          setSessionId(session.id);
          setSessionToken(session.token);
          response = await fetchWithTimeout(`${baseUrl}/api/chat/history/${session.id}`, {
            headers: { "X-Session-Token": session.token },
          }, HISTORY_TIMEOUT_MS);
        }

        if (active) onReachable();
        if (!response.ok) throw new Error(`History request failed: ${response.status}`);
        const data = await response.json() as { messages?: Array<{ role: string; content?: string }> };
        if (!active || conversationTouched.current) return;
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          const formatted: UIMessage[] = data.messages.map(
            (m: { role: string; content?: string }, i: number) => ({
              id: `history-${i}`,
              role: m.role === "assistant" ? "assistant" : "user",
              parts: [{ type: "text", text: m.content || "" }],
            }),
          );
          setMessages(formatted);
        }
      } catch {
        if (active && !sessionReady) setChatError(OFFLINE_MESSAGE);
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [baseUrl, setMessages, onReachable, attempt]);

  const customSendMessage = (text: string) => {
    if (!sessionId || !sessionToken) return;
    conversationTouched.current = true;
    setChatError("");
    void sendMessage(
      { text },
      {
        body: { session_id: sessionId },
        headers: { "X-Session-Token": sessionToken },
      },
    ).catch(() => {
      setChatError(SEND_FAILED_MESSAGE);
    });
  };

  const isTyping = status === "submitted" || status === "streaming";
  const latestMessage = messages[messages.length - 1];
  const latestAssistantText = latestMessage?.role === "assistant" ? messageText(latestMessage) : "";
  const showThinker = isTyping && !latestAssistantText;

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => textareaRef.current?.focus(), 100);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const preventTouchMove = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".chat-scroll-area")) e.preventDefault();
    };
    document.addEventListener("touchmove", preventTouchMove, { passive: false });

    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("touchmove", preventTouchMove);
    };
  }, [isOpen]);

  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current === "streaming" && status === "ready") sfx.receive();
    prevStatus.current = status;
  }, [status]);

  useEffect(() => {
    if (sdkError) setChatError(SEND_FAILED_MESSAGE);
  }, [sdkError]);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    adjustHeight();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    } else if (!["Shift", "Meta", "Control", "Alt"].includes(e.key)) {
      sfx.key();
    }
  };

  const submitMessage = () => {
    if (!input.trim() || isTyping || historyLoading || !sessionId || !sessionToken) return;
    sfx.send();
    customSendMessage(input.trim());
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    scrollToBottom();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const refreshChat = async () => {
    if (historyLoading || isTyping) return;
    setHistoryLoading(true);
    setChatError("");
    try {
      const nextSession = await createSession(baseUrl);
      conversationTouched.current = false;
      setSessionId(nextSession.id);
      setSessionToken(nextSession.token);
      setMessages(INITIAL_MESSAGES);
      setInput("");
    } catch {
      setChatError(OFFLINE_MESSAGE);
    } finally {
      setHistoryLoading(false);
    }
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);

  useEffect(() => {
    if (!userScrolledUp.current) messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages, isTyping]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    setShowScrollBtn(distanceToBottom > 120);
    userScrolledUp.current = distanceToBottom > 80;
  };

  const scrollToBottom = () => {
    userScrolledUp.current = false;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const atTop = scrollTop <= 0 && e.deltaY < 0;
      const atBottom = scrollTop + clientHeight >= scrollHeight - 1 && e.deltaY > 0;
      if (atTop || atBottom) e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const suggestions = [
    { label: "Who is Rahul?", question: "Who is Rahul?" },
    { label: "His projects", question: "His projects" },
    { label: "Experience", question: "Work experience" },
    { label: "Skills", question: "Skills & technologies" },
  ];
  const ready = Boolean(sessionId && sessionToken) && !historyLoading;

  const handleSuggestionClick = (text: string) => {
    if (!ready || isTyping) return;
    sfx.send();
    customSendMessage(text);
  };

  const headerButton = "zero-round-button bg-[#111111] text-white hover:bg-white hover:text-[#111111] disabled:cursor-wait disabled:opacity-60";

  return (
    <motion.div
      role="dialog"
      aria-label="Chat with Zero, Rahul's AI assistant"
      initial={{ opacity: 0, y: 30 }}
      animate={isOpen ? { opacity: 1, y: 0, visibility: "visible" } : { opacity: 0, y: 30, visibility: "hidden" }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      aria-hidden={!isOpen}
      style={{ height: viewportHeight ? `${viewportHeight}px` : undefined }}
      className={`chat-hud-shell fixed inset-0 sm:inset-auto sm:bottom-24 sm:right-6 w-full sm:w-[430px] h-[100dvh] sm:h-[620px] max-h-[100dvh] sm:max-h-[calc(100dvh-120px)] bg-racing-red sm:rounded-[22px] overflow-hidden z-[130] sm:shadow-[0_24px_60px_rgba(80,8,14,0.36)] ${isOpen ? "pointer-events-auto" : "pointer-events-none"} ${ammonite.variable}`}
    >
      <div className="flex h-full flex-col">
        <header className="zero-header relative shrink-0 overflow-hidden text-white">
          <svg className="zero-web" viewBox="0 -60 720 320" width="720" height="320" fill="none" stroke="#a81f28" strokeWidth="1.4" aria-hidden="true">
            <path d={WEB_PATHS} />
          </svg>

          <div className="zero-mask">
            {showThinker && (
              <svg className="zero-sense" viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {SENSE_PATHS.map((d, i) => <path key={d} d={d} style={{ animationDelay: `${Math.abs(i - 3) * 90}ms` }} />)}
              </svg>
            )}
            <Image src="/mask-circle.png" alt="" fill sizes="98px" className="rounded-full object-cover" />
          </div>

          <div className="zero-title">
            <h3 className="zero-name font-ammonite lowercase leading-none">zero</h3>
            <p className="mt-1.5 text-[13px] font-bold leading-tight">{showThinker ? "Thinking..." : STATUS_TEXT[serverState]}</p>
          </div>

          <div className="zero-actions">
            {messages.length > 1 && (
              <button type="button" onClick={() => void refreshChat()} disabled={historyLoading || isTyping} title="Start a fresh chat" aria-label="Start a fresh chat" className={headerButton}>
                <RotateCcw size={16} />
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close chat" className={headerButton}>
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[22px] bg-[#14151a]">
          <div className="relative min-h-0 flex-1">
            <div ref={scrollContainerRef} onScroll={handleScroll} className="chat-scroll-area zero-scroll h-full overflow-y-auto overscroll-contain px-4 pb-3 pt-5 sm:px-[18px]">
              <div className="space-y-3.5">
                {messages.map((message, i) => {
                  if (message.role === "assistant" && !messageText(message)) return null;
                  return (
                    <motion.div key={message.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
                      <MessageBubble message={message} isLast={i === messages.length - 1 && isTyping} canCopy={message.id !== INITIAL_MESSAGES[0].id} />
                    </motion.div>
                  );
                })}
                {showThinker && (
                  <div role="status" aria-label="Zero is thinking" className="zero-typing">
                    <span /><span /><span />
                  </div>
                )}
                {chatError && (
                  <div role="alert" className="rounded-[14px] border border-racing-red bg-racing-red/15 px-4 py-3 text-[14px] font-medium leading-relaxed text-white">
                    <p>{chatError}</p>
                    {!ready && (
                      <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-2.5 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-[#111111] transition-colors hover:bg-zinc-200">
                        Try again
                      </button>
                    )}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <AnimatePresence>
              {showScrollBtn && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: "-50%", y: 10 }}
                  animate={{ opacity: 1, x: "-50%", y: 0 }}
                  exit={{ opacity: 0, x: "-50%", y: 10 }}
                  onClick={scrollToBottom}
                  className="absolute bottom-3 left-1/2 z-20 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-bold text-[#111111] shadow-[0_6px_20px_rgba(0,0,0,0.5)]"
                >
                  <ChevronDown size={15} className="text-racing-red" />
                  Scroll down
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {messages.length <= 1 && !chatError && (
            <div className="flex shrink-0 flex-wrap gap-1.5 px-4 pb-3 sm:px-[18px]">
              {suggestions.map(({ label, question }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleSuggestionClick(question)}
                  disabled={!ready || isTyping}
                  className="whitespace-nowrap rounded-full bg-[#24262e] px-[13px] py-2 text-[13px] font-bold text-white transition-colors hover:bg-racing-red disabled:text-zinc-400 disabled:hover:bg-[#24262e]"
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="shrink-0 px-3.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] pt-1 sm:px-4">
            <form onSubmit={handleSubmit} className="flex items-end rounded-[26px] bg-white p-[5px] pl-[18px] focus-within:shadow-[0_0_0_2px_#14151a,0_0_0_4px_#d62e37]">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                maxLength={MAX_INPUT_CHARS}
                disabled={!ready}
                onFocus={() => {
                  if (window.innerWidth < 640) setTimeout(() => window.scrollTo(0, 0), 100);
                }}
                aria-label="Ask Zero about Rahul"
                placeholder={ready ? "Ask about Rahul..." : historyLoading ? "Connecting..." : "Zero is offline"}
                rows={1}
                className="zero-input min-h-[42px] max-h-[120px] flex-1 resize-none bg-transparent py-[9px] text-base font-semibold leading-6 text-[#111111] placeholder:text-[#666666] focus:outline-none sm:text-[15px]"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!input.trim() || isTyping || !ready}
                className="ml-2 grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-racing-red text-white transition-[background-color,transform] hover:bg-red-700 active:scale-95 disabled:cursor-not-allowed"
              >
                <ArrowRight size={19} strokeWidth={2.4} />
              </button>
            </form>
            <p className="zero-joke mt-2 select-none text-center text-[12px] font-medium text-zinc-400">I survived my trip to Manipur!</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
