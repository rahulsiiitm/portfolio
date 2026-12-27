"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { SantaHat } from "../winter/art";
import { Caveat } from "next/font/google";
import { sfx } from "./sound";
import Image from "next/image";

const ChatWindow = dynamic(() => import("./ChatWindow"), { ssr: false });
const caveat = Caveat({ subsets: ["latin"], weight: ["600"], display: "swap" });

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [serverState, setServerState] = useState<"checking" | "online" | "offline">("checking");
  const backendUrl = process.env.NEXT_PUBLIC_CHAT_API_URL || "http://localhost:8000/api/chat";
  const baseUrl = backendUrl.replace(/\/api\/chat\/?$/, "");

  useEffect(() => {
    let active = true;
    let retryId: number | undefined;
    const ping = async () => {
      if (retryId) window.clearTimeout(retryId);
      if (active) setServerState("checking");
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const url = `${baseUrl}/ready`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (active) setServerState(res.ok ? "online" : "offline");
      } catch {
        if (active) setServerState("offline");
      } finally {
        if (active) retryId = window.setTimeout(ping, 60_000);
      }
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") void ping(); };
    ping();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      active = false;
      if (retryId) window.clearTimeout(retryId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [baseUrl]);

  const markOnline = useCallback(() => setServerState("online"), []);

  const toggle = () => {
    if (!isOpen) sfx.open(); else sfx.close();
    if (!isOpen) setHasOpened(true);
    setIsOpen((open) => !open);
  };

  const statusColor = serverState === "online" ? "bg-emerald-500" : serverState === "checking" ? "bg-zinc-400" : "bg-zinc-600";

  return (
    <>
      {hasOpened && (
        <ChatWindow
          isOpen={isOpen}
          serverState={serverState}
          onReachable={markOnline}
          onClose={() => { sfx.close(); setIsOpen(false); }}
        />
      )}

      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center justify-end pointer-events-none">
        {!isOpen && (
          <div className={`zero-chat-hint hidden lg:block mr-4 rounded-[16px_16px_4px_16px] bg-[#14151a] px-4 py-2 text-xl leading-tight text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${caveat.className}`}>
            Tap to chat with ZERO
          </div>
        )}

        <div className="relative pointer-events-auto">
          {/* Rotating scan ring (hidden when open to save GPU power) */}
          {!isOpen && (
            <div className="absolute inset-[-5px] rounded-full border border-racing-red/35 pointer-events-none" />
          )}

          <button
            className="w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-full bg-black border border-racing-red shadow-[0_10px_28px_rgba(0,0,0,0.35),0_0_14px_rgba(214,46,55,0.35)] flex items-center justify-center relative group z-10 overflow-hidden transition-[transform,box-shadow] duration-200 hover:scale-[1.04] hover:shadow-[0_0_20px_rgba(214,46,55,0.55)] active:scale-95"
            onClick={toggle}
            aria-label={isOpen ? "Close chat" : "Open chat"}
            aria-expanded={isOpen}
          >
            <div className="absolute inset-0 bg-racing-red opacity-0 group-hover:opacity-20 transition-opacity rounded-full overflow-hidden pointer-events-none" />
            <Image src="/mask-circle.png" alt="Chat" fill sizes="64px" className="object-cover rounded-full" />
          </button>

          <SantaHat className="pointer-events-none absolute -left-[17px] -top-[27px] z-20 w-[58px] -rotate-[20deg]" />

          {!isOpen && (
            <span className="absolute bottom-0 right-0 flex h-4 w-4 transform translate-x-1/4 translate-y-1/4 z-20">
              {serverState === "online" && (
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${statusColor} opacity-75`}></span>
              )}
              <span className={`relative inline-flex rounded-full h-full w-full ${statusColor} border-2 border-black`}></span>
            </span>
          )}
        </div>
      </div>
    </>
  );
}
