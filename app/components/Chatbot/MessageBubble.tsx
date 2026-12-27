"use client";

import { UIMessage } from "ai";
import { motion } from "framer-motion";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Check } from "lucide-react";

function renderInline(text: string, keyPrefix: string) {
  const parts = text
    .split(/(\[(?:[^\]]+)\]\((?:[^)]+)\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
    .filter(Boolean);

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = linkMatch[2].trim();
      if (!/^https?:\/\//i.test(href) && !href.startsWith("/")) {
        return <Fragment key={key}>{linkMatch[1]}</Fragment>;
      }
      return (
        <a key={key} href={href} target={href.startsWith("/") ? undefined : "_blank"} rel={href.startsWith("/") ? undefined : "noopener noreferrer"} className="font-medium text-red-400 underline decoration-red-500/45 underline-offset-2 transition-colors hover:text-red-300 break-words">
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={key} className="rounded-[4px] border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[13px] text-red-300 break-all">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 1) {
      return <em key={key} className="italic text-zinc-300">{part.slice(1, -1)}</em>;
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function normalizeListMarkers(text: string) {
  let insideFence = false;
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      if (/^\s*```/.test(line)) {
        insideFence = !insideFence;
        return line;
      }
      if (insideFence) return line;
      return line.replace(/([^\n])\s+▸\s+/g, "$1\n▸ ");
    })
    .join("\n");
}

function renderFormatted(text: string) {
  const lines = normalizeListMarkers(text).split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  const startsBlock = (line: string) => {
    const value = line.trim();
    return !value || /^```/.test(value) || /^#{1,6}\s+/.test(value) || /^---+$/.test(value) || /^>\s?/.test(value) || /^(?:[-*]|▸)\s+/.test(value) || /^\d+[.)]\s+/.test(value);
  };

  while (index < lines.length) {
    const trimmed = lines[index].trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const fence = trimmed.match(/^```([\w+#.-]*)\s*$/);
    if (fence) {
      const language = fence[1] || "code";
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test(lines[index].trim())) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <div key={`code-${index}`} className="overflow-hidden rounded-[8px] border border-white/10 bg-[#090a0d] shadow-[0_8px_20px_rgba(0,0,0,0.2)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.035] px-3 py-1.5">
            <span className="font-mono text-[12px] text-zinc-400">{language}</span>
          </div>
          <pre className="max-w-full overflow-x-auto zero-scroll px-3.5 py-3 text-[13px] leading-6 text-zinc-200">
            <code className="font-mono whitespace-pre">{codeLines.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.*)/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(
        <div key={`heading-${index}`} className={`${level <= 2 ? "text-[17px]" : "text-[15px]"} font-bold leading-snug text-white`}>
          {renderInline(heading[2], `heading-${index}`)}
        </div>
      );
      index += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<div key={`rule-${index}`} className="h-px bg-white/10" />);
      index += 1;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote key={`quote-${index}`} className="border-l-2 border-racing-red pl-3 text-[15px] leading-relaxed text-zinc-300">
          {renderInline(quoteLines.join(" "), `quote-${index}`)}
        </blockquote>
      );
      continue;
    }

    if (/^(?:[-*]|▸)\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^(?:[-*]|▸)\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^(?:[-*]|▸)\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`list-${index}`} className="space-y-2">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-2.5 text-[15px] leading-relaxed text-zinc-100">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rotate-45 bg-racing-red" />
              <span className="min-w-0 break-words">{renderInline(item, `list-${index}-${itemIndex}`)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+[.)]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ordered-${index}`} className="space-y-1.5">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="grid grid-cols-[20px_1fr] gap-2 text-[15px] leading-relaxed text-zinc-100">
              <span className="font-bold text-red-400">{itemIndex + 1}.</span>
              <span className="min-w-0 break-words">{renderInline(item, `ordered-${index}-${itemIndex}`)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paragraph: string[] = [trimmed];
    index += 1;
    while (index < lines.length && !startsBlock(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`} className="break-words text-[15px] leading-relaxed text-zinc-100">
        {renderInline(paragraph.join(" "), `paragraph-${index}`)}
      </p>
    );
  }

  return <div className="min-w-0 space-y-3">{blocks}</div>;
}
function useSmoothText(target: string) {
  const [visibleText, setVisibleText] = useState(target);
  const visibleRef = useRef(target);
  const targetRef = useRef(target);

  useEffect(() => {
    targetRef.current = target;


    let frameId = 0;
    const reveal = () => {
      const current = visibleRef.current;
      const desired = targetRef.current;
      if (current === desired) return;

      if (!desired.startsWith(current)) {
        visibleRef.current = desired;
        setVisibleText(desired);
        return;
      }

      const remaining = desired.length - current.length;
      const step = remaining > 90 ? 4 : remaining > 45 ? 3 : remaining > 18 ? 2 : 1;
      const next = desired.slice(0, current.length + step);
      visibleRef.current = next;
      setVisibleText(next);
      frameId = requestAnimationFrame(reveal);
    };

    if (visibleRef.current !== targetRef.current) frameId = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frameId);
  }, [target]);

  return visibleText;
}
export default function MessageBubble({
  message,
  isLast,
  canCopy = true,
}: {
  message: UIMessage;
  isLast?: boolean;
  canCopy?: boolean;
}) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const fullText = message.parts
    .filter((p) => p.type === "text")
    .map((p) => (p as { type: "text"; text: string }).text)
    .join("\n");

  const displayedText = useSmoothText(fullText);

  const handleCopy = () => {
    navigator.clipboard.writeText(fullText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <p className="max-w-[86%] whitespace-pre-wrap break-words rounded-[16px_16px_4px_16px] bg-racing-red px-4 py-[11px] text-[15px] font-bold leading-relaxed text-white">{fullText}</p>
      </div>
    );
  }

  return (
    <div className="group flex flex-col items-start">
      <div className="min-w-0 max-w-[92%] rounded-[4px_16px_16px_16px] bg-[#24262e] px-[15px] py-3 font-medium">
        {renderFormatted(displayedText)}
        {isLast && (
          <motion.span
            className="ml-1 inline-block h-[15px] w-[6px] rounded-[1px] bg-racing-red align-middle"
            animate={{ opacity: [1, 1, 0, 0] }}
            transition={{ duration: 0.8, repeat: Infinity, times: [0, 0.5, 0.5, 1] }}
          />
        )}
      </div>
      {canCopy && !isLast && (
        <button
          type="button"
          onClick={handleCopy}
          className="zero-copy mt-1 flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] font-semibold text-zinc-400 hover:text-white"
        >
          {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </div>
  );
}
