"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLenis } from "lenis/react";
import { ArrowDownRight, ChevronDown, Code2, Github, Linkedin, Mail } from "lucide-react";
import CurrentYear from "./CurrentYear";

const menuLinks = [
  { label: "Home", href: "/", id: "01" },
  { label: "Projects", href: "#projects", id: "02" },
  { label: "Tech Stack", href: "#tech", id: "03" },
  { label: "Experience", href: "#experience", id: "04" },
  { label: "Achievements", href: "#achievements", id: "05" },
  { label: "Contact", href: "#contact", id: "06" },
];

const socials = [
  { label: "GitHub", href: "https://github.com/rahulsiiitm", icon: Github },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/rahulsharma2k4/", icon: Linkedin },
  { label: "LeetCode", href: "https://leetcode.com/u/rahul2k4/", icon: Code2 },
  { label: "Email", href: "mailto:rahulsharma.hps@gmail.com", icon: Mail },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDarkText, setIsDarkText] = useState(false);
  const pathname = usePathname();
  const lenis = useLenis();

  useEffect(() => {
    let ticking = false;
    let frameId = 0;

    const checkBackground = () => {
      // Look past the loading screen, or its red would decide the text colour until the first scroll.
      const element = document.elementsFromPoint(window.innerWidth / 2, 40).find((el) => !el.closest(".site-loader")) ?? null;
      let current = element as HTMLElement | null;
      while (current && current !== document.body) {
        const bg = window.getComputedStyle(current).backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
          const rgb = bg.match(/\d+/g)?.map(Number);
          if (rgb) setIsDarkText((rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 > 128);
          return;
        }
        current = current.parentElement;
      }
      setIsDarkText(false);
    };

    const onScroll = () => {
      if (!ticking) {
        frameId = window.requestAnimationFrame(() => {
          checkBackground();
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    checkBackground();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const toggleMenu = () => setIsOpen((open) => !open);

  const resolvedHref = (href: string) => href.startsWith("#") && pathname !== "/" ? `/${href}` : href;
  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setIsOpen(false);
    if (href.startsWith("#")) {
      event.preventDefault();
      if (lenis) {
        lenis.scrollTo(href);
      } else {
        document.querySelector(href)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else if (href === "/" && pathname === "/") {
      event.preventDefault();
      if (lenis) {
        lenis.scrollTo(0);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const textColor = isDarkText && !isOpen ? "text-carbon-black" : "text-white";
  const lineColor = isDarkText && !isOpen ? "bg-carbon-black" : "bg-white";

  return (
    <>
      <nav className="fixed inset-x-0 top-0 z-[120] flex items-center justify-between px-4 py-4 pointer-events-none sm:px-7 md:px-12 md:py-6">
        <Link href="/" onClick={(event) => handleLinkClick(event, "/")} className="flex items-center gap-2 pointer-events-auto">
          <Image src="/Y21.png" alt="Rahul Sharma" width={34} height={34} className="h-8 w-8 object-contain" priority />
          <span className={`text-base font-black uppercase tracking-tighter transition-colors ${textColor}`}>Rahul<span className="text-racing-red">.dev</span></span>
        </Link>
        <button type="button" onClick={toggleMenu} aria-expanded={isOpen} aria-controls="site-menu" aria-label={isOpen ? "Close menu" : "Open menu"} className={`group flex items-center gap-3 pointer-events-auto sm:gap-5 ${textColor}`}>
          <span className="hidden items-center gap-3 text-sm font-semibold uppercase sm:flex sm:text-base">
            {isOpen ? "Close" : "Chapters"}
            <ChevronDown className={`h-5 w-5 stroke-[2.5] transition-all duration-500 ${isOpen ? "rotate-180 opacity-0" : "rotate-0 opacity-100 group-hover:translate-y-0.5"}`} />
          </span>
          <span className="relative block h-11 w-12 sm:h-12 sm:w-14" aria-hidden="true">
            <span className={`absolute left-0 top-1/2 h-[3px] w-full origin-center transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${isOpen ? "translate-y-0 rotate-45 bg-white" : `-translate-y-[6px] -skew-x-[18deg] ${lineColor}`}`} />
            <span className={`absolute left-0 top-1/2 h-[3px] w-full origin-center transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${isOpen ? "translate-y-0 -rotate-45 bg-white" : `translate-y-[6px] -skew-x-[18deg] ${lineColor}`}`} />
          </span>
        </button>
      </nav>

      <div id="site-menu" aria-hidden={!isOpen} className={`fixed inset-0 z-[110] h-[100svh] overflow-hidden bg-[#030312] text-white transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] ${isOpen ? "translate-y-0 pointer-events-auto" : "-translate-y-full pointer-events-none"}`}>
        <div className="absolute inset-0 opacity-[0.055] bg-grid-pattern" />
        <div className="absolute -right-[12vw] top-[7vh] select-none text-[44vw] font-black italic leading-none text-white/[0.025]">21</div>
        <div className="relative grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(5rem,env(safe-area-inset-top))] sm:gap-4 sm:px-8 md:grid-cols-[minmax(240px,0.68fr)_1.32fr] md:grid-rows-1 md:px-12 md:pb-8 md:pt-24 lg:gap-16">
          <aside className={`order-2 flex min-h-0 flex-col justify-end transition-all duration-700 md:order-1 ${isOpen ? "translate-y-0 opacity-100 delay-300" : "-translate-y-8 opacity-0"}`}>
            <div className="hidden max-w-sm rounded-[6px] border border-white/10 bg-white/[0.06] p-5 backdrop-blur-md md:block">
              <div className="mb-10 flex items-start justify-between"><span className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/45">Currently building</span><span className="text-racing-red">●</span></div>
              <p className="text-2xl font-medium leading-tight">AI systems with speed,<br />clarity and character.</p>
              <Link href={resolvedHref("#projects")} onClick={(event) => handleLinkClick(event, resolvedHref("#projects"))} className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs uppercase tracking-[0.2em] transition-colors hover:text-racing-red">Explore selected work <ArrowDownRight size={18} /></Link>
            </div>
            <div className="mt-3 flex items-center gap-2 sm:mt-5 sm:gap-3 text-white/55">{socials.map((social) => { const Icon = social.icon; return <a key={social.label} href={social.href} target={social.href.startsWith("http") ? "_blank" : undefined} rel={social.href.startsWith("http") ? "noreferrer" : undefined} aria-label={social.label} title={social.label} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 transition-all hover:-translate-y-1 hover:border-racing-red hover:text-white"><Icon size={17} /></a>; })}</div>
          </aside>

          <main className="order-1 flex min-h-0 flex-col justify-center pt-1 md:order-2">
            <p className={`mb-4 font-mono text-[10px] uppercase tracking-[0.32em] text-racing-red transition-all duration-500 ${isOpen ? "translate-y-0 opacity-100 delay-300" : "-translate-y-6 opacity-0"}`}>Portfolio index / <CurrentYear /></p>
            <div className="flex flex-col">
              {menuLinks.map((link, index) => (
                <Link key={link.id} href={resolvedHref(link.href)} onClick={(event) => handleLinkClick(event, resolvedHref(link.href))} style={{ transitionDelay: isOpen ? `${360 + index * 55}ms` : "0ms" }} className={`group flex min-h-0 items-baseline gap-3 border-b border-white/10 py-[clamp(0.18rem,0.65vh,0.48rem)] transition-all duration-500 md:gap-5 ${isOpen ? "translate-y-0 opacity-100" : "-translate-y-8 opacity-0"}`}>
                  <span className="font-mono text-[9px] text-white/35 transition-colors group-hover:text-racing-red">{link.id}</span>
                  <span className="text-[clamp(2rem,5.25vw,5.6rem)] font-black uppercase leading-[0.9] tracking-normal transition-all group-hover:translate-x-3 group-hover:text-racing-red max-[420px]:text-[clamp(1.65rem,11vw,3.2rem)]">{link.label}</span>
                </Link>
              ))}
            </div>
            <div className={`mt-5 flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-white/35 transition-all duration-500 ${isOpen ? "translate-y-0 opacity-100 delay-700" : "-translate-y-5 opacity-0"}`}><span>Rahul Sharma</span><span className="hidden sm:inline">Searching for location · --.----° N</span></div>
          </main>
        </div>
      </div>
    </>
  );
}
