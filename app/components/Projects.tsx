"use client";
import SnowCaps from "./winter/SnowCaps";
import { useEffect, useRef, useState } from "react";
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronRight, Layers } from "lucide-react";
import Image from "next/image";
import { useGsapWhenVisible } from "./useGsapWhenVisible";

type ProjectLinks = { github?: string; demo?: string; backend?: string; website?: string; download?: string; pypi?: string; } | null;

type Project = {
  id: string; title: string; category: string; description: string; year: string;
  colorClass: string; bgImage: string; links: ProjectLinks; slug?: string;
  confidential?: boolean; inProgress?: boolean; isArchive?: boolean;
};

const projects: Project[] = [
  {
    id: "01",
    title: "SUTRA",
    category: "AI / RAG",
    description: "Production RAG-based knowledge assistant for IIT Roorkee's Academic Affairs. Features Qdrant native hybrid search with server-side RRF, TEI embedding offload, and a hardened zero-downtime CI/CD deployment.",
    year: "2026",
    colorClass: "bg-zinc-900",
    bgImage: "/projects/sutra.webp",
    slug: "sutra",
    links: { backend: "https://sutra.iitr.ac.in" }
  },
  {
    id: "02",
    title: "VidChain",
    category: "FORENSIC AI / RAG",
    description: "Multimodal RAG framework for forensic video intelligence. Built the IRIS engine to enable cross-video entity tracking and natural language forensic queries at the edge.",
    year: "2026",
    colorClass: "bg-zinc-900",
    bgImage: "/projects/vidchain.webp",
    slug: "vidchain",
    links: { github: "https://github.com/rahulsiiitm/videochain-python", pypi: "https://pypi.org/project/VidChain/" }
  },
  {
    id: "03",
    title: "AgriHive",
    category: "AI / AGRI-TECH",
    description: "Multilingual AI farming assistant achieving 92% disease detection accuracy. Engineered with TensorFlow, Gemini API, and an offline-first Firebase architecture for rural accessibility.",
    year: "2025",
    colorClass: "bg-zinc-900",
    bgImage: "/projects/AgriHive.webp",
    slug: "agrihive",
    links: { github: "https://github.com/rahulsiiitm/AgriHive-Frontend", demo: "https://agrihive-c8f6b.web.app/" }
  }
];




export default function Projects() {
  const containerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const speedDisplayRef = useRef<HTMLSpanElement>(null);
  const f1ImageRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const updateMobileProgress = () => {
    const container = containerRef.current;
    const progressBar = progressBarRef.current;
    if (!container || !progressBar || window.innerWidth >= 768) return;
    const scrollableWidth = container.scrollWidth - container.clientWidth;
    const progress = scrollableWidth > 0 ? container.scrollLeft / scrollableWidth : 0;
    progressBar.style.width = `${Math.min(1, Math.max(0, progress)) * 100}%`;
  };

  useGsapWhenVisible(containerRef, (gsap) => {
    const ctx = gsap.context(() => {
      if (!trackRef.current || !containerRef.current || !progressBarRef.current) return;

      const totalWidth = trackRef.current.offsetWidth;
      const viewportWidth = window.innerWidth;
      const isMobile = viewportWidth < 768;
      const cardElements = gsap.utils.toArray<HTMLElement>(".project-card");
      if (isMobile) {
        gsap.set(trackRef.current, { clearProps: "transform" });
        return;
      }
      const resetCardTilt = () => {
        if (isMobile) return;
        gsap.killTweensOf(cardElements, "skewX");
        gsap.to(cardElements, { skewX: 0, duration: 0.35, ease: "power3.out", overwrite: true });
      };

      const scrollTween = gsap.to(trackRef.current, {
        x: -(totalWidth - viewportWidth),
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          pin: true,
          scrub: isMobile ? 1 : 0.5,
          start: "top top",
          end: isMobile ? "+=1200" : "+=2500",
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!self.isActive) {
              resetCardTilt();
              return;
            }
            const velocity = Math.abs(self.getVelocity());
            const normalizedSpeed = Math.min(Math.round(velocity / 10), 450);

            if (speedDisplayRef.current) {
              speedDisplayRef.current.textContent = normalizedSpeed.toString().padStart(3, '0');
            }
            if (progressBarRef.current) {
              progressBarRef.current.style.width = `${self.progress * 100}%`;
            }

            // Skip heavy effects on mobile
            if (!isMobile) {
              const redlineOpacity = gsap.utils.clamp(0, 0.8, (normalizedSpeed - 100) / 350);
              gsap.set(".project-speed-glow", { opacity: redlineOpacity });

              if (velocity > 50) {
                const skewAmount = self.getVelocity() / 300;
                const clampedSkew = gsap.utils.clamp(-10, 10, skewAmount);
                gsap.to(cardElements, { skewX: -clampedSkew, duration: 0.25, ease: "power2.out", overwrite: "auto" });
              } else {
                resetCardTilt();
              }
            }
          },
          onScrubComplete: resetCardTilt,
          onToggle: (self) => { if (!self.isActive) resetCardTilt(); },
          onLeave: () => {
            resetCardTilt();
            if (speedDisplayRef.current) speedDisplayRef.current.textContent = "000";
            if (!isMobile) gsap.to(".project-speed-glow", { opacity: 0, duration: 0.2 });
          },
          onLeaveBack: () => {
            resetCardTilt();
            if (speedDisplayRef.current) speedDisplayRef.current.textContent = "000";
            if (!isMobile) gsap.to(".project-speed-glow", { opacity: 0, duration: 0.2 });
          }
        },
      });

      if (f1ImageRef.current && !isMobile) {
        gsap.to(f1ImageRef.current, {
          x: -200, ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "+=3500",
            scrub: 0.5
          }
        });
      }

      // Parallax on cards — desktop only
      if (!isMobile) {
        cardElements.forEach((card) => {
          const image = card.querySelector(".project-image-inner") as HTMLElement | null;
          if (image) {
            gsap.to(image, {
              x: 10,
              ease: "none",
              scrollTrigger: {
                trigger: card,
                containerAnimation: scrollTween,
                start: "left right",
                end: "right left",
                scrub: 0.5
              }
            });
          }
        });
      }
    }, containerRef);

    return () => ctx.revert();
  });

  const [inspectProject, setInspectProject] = useState<Project | null>(null);

  useEffect(() => {
    if (!inspectProject) return;
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInspectProject(null);
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      previouslyFocused?.focus();
    };
  }, [inspectProject]);

  const handleProjectClick = (project: Project) => {
    if (project.slug) router.push(`/projects/${project.slug}`);
  };

  const openInspect = (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    setInspectProject(project);
  };

  return (
    <section
      id="projects"
      ref={containerRef}
      onScroll={updateMobileProgress}
      className="relative h-[100svh] min-h-[560px] bg-black text-white overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory md:overflow-hidden md:snap-none"
    >
      {/* Desktop backdrop stays viewport-sized while GSAP moves the track. */}
      <div
        ref={f1ImageRef}
        className="hidden md:block absolute top-0 -left-[10%] w-[120%] h-full z-0 pointer-events-none"
        style={{ willChange: "transform" }}
      >
        <Image src="/bg2.jpg" alt="" fill priority={false} sizes="120vw" className="object-cover object-center" />
      </div>
      <div className="hidden md:block absolute inset-0 bg-black/50 z-0 pointer-events-none" />
      <div className="hidden md:block absolute inset-0 z-0 bg-grid-pattern opacity-10 pointer-events-none" style={{ filter: 'invert(1)' }} />

      {/* HUD Header */}
      <div className="absolute top-16 sm:top-20 md:top-24 left-0 px-4 sm:px-8 md:px-12 z-20 pointer-events-none">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-1.5 h-1.5 bg-red-600 rounded-full animate-pulse" />
          <span className="text-[9px] sm:text-[10px] font-bold tracking-[0.15em] uppercase text-red-500">
            Race Logic / v1.0
          </span>
        </div>
        <h2 className="text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black uppercase tracking-wide leading-none">
          Selected <span className="stroke-text">Works</span>
        <SnowCaps /></h2>
      </div>

      {/* HUD Speedometer */}
      <div className="absolute top-16 sm:top-20 md:top-24 right-0 px-4 sm:px-8 md:px-12 z-20 pointer-events-none text-right">
        <p className="text-[8px] sm:text-[9px] font-bold tracking-[0.2em] uppercase text-gray-500 mb-0.5">
          Scroll Velocity
        </p>
        <div className="flex items-baseline gap-1 justify-end">
          <span
            ref={speedDisplayRef}
            className="text-2xl sm:text-4xl md:text-5xl font-black font-mono text-red-500 leading-none tabular-nums"
          >
            000
          </span>
          <span className="text-[9px] sm:text-xs font-bold text-gray-500">KM/H</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-2/3 md:w-1/2 max-w-md h-1.5 md:h-2 bg-zinc-800/60 z-20 border border-white/10 rounded-full overflow-hidden">
        <div
          ref={progressBarRef}
          className="h-full bg-red-600 w-0 rounded-full shadow-[0_0_8px_rgba(214,46,55,0.5)]"
          style={{ willChange: "width" }}
        />
      </div>

      {/* Horizontal Track */}
      <div
        ref={trackRef}
        className="relative isolate flex h-full items-end pl-4 sm:pl-8 md:pl-12 pb-10 sm:pb-12 md:pb-16"
        style={{ width: "fit-content", willChange: "transform" }}
      >
        {/* Mobile uses native horizontal scrolling, so its backdrop must match the full track width. */}
        <div className="absolute inset-0 -z-10 md:hidden pointer-events-none overflow-hidden">
          <Image src="/bg2.jpg" alt="" fill priority={false} sizes="100vw" className="object-cover object-center" />
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute inset-0 bg-grid-pattern opacity-10" style={{ filter: 'invert(1)' }} />
        </div>

        {projects.map((project) => (
          <div
            key={project.id}
            className="project-card relative flex-shrink-0 snap-start mr-4 sm:mr-8 md:mr-16 border border-white/10 bg-zinc-900/80 group origin-bottom-left overflow-hidden shadow-2xl
              w-[80vw] sm:w-[70vw] md:w-[58vw]
              h-[58vh] sm:h-[62vh] md:h-[64vh]
              flex flex-col md:flex-row"
          >
            {/* Top red line on hover */}
            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-red-600 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

            {/* Speed glow — desktop only via CSS */}
            <div className="project-speed-glow hidden md:block absolute inset-0 bg-red-600 mix-blend-overlay opacity-0 pointer-events-none z-20 will-change-opacity" />

            {/* Badges */}
            {project.confidential && (
              <div className="absolute top-2.5 right-2.5 z-30 px-2 py-1 bg-red-500/20 border border-red-500/40 rounded-full">
                <span className="text-[9px] font-semibold text-red-300">NDA</span>
              </div>
            )}
            {project.inProgress && (
              <div className="absolute top-2.5 right-2.5 z-30 px-2 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full">
                <span className="text-[9px] font-semibold text-amber-300">Ongoing</span>
              </div>
            )}

            {/* Image */}
            <div
              className={`w-full md:w-[58%] h-[42%] md:h-full ${project.colorClass} relative overflow-hidden border-b md:border-b-0 md:border-r border-white/10 cursor-pointer`}
              onClick={() => handleProjectClick(project)}
            >
              {project.bgImage && (
                <Image
                  src={project.bgImage}
                  alt={project.title}
                  fill
                  sizes="(max-width: 767px) 80vw, 34vw"
                  className="project-image-inner absolute inset-0 w-full h-full object-cover object-left opacity-60 group-hover:opacity-80 transition-opacity duration-500"
                />
              )}
              <span className="absolute inset-0 flex items-center justify-center text-[5rem] sm:text-[7rem] md:text-[10rem] font-black text-white/5 select-none pointer-events-none">
                {project.id}
              </span>
              <div className="absolute inset-0 bg-red-600/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 mix-blend-overlay" />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 scale-90 group-hover:scale-100 pointer-events-none">
                <div className="slant-square-control bg-white text-black shadow-xl [--slant-icon-hover:#fff]">
                  <ArrowRight size={22} />
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="w-full md:w-[42%] h-[58%] md:h-full p-4 sm:p-5 md:p-8 flex flex-col justify-between bg-black/40">
              <div className="flex justify-between items-center border-b border-white/10 pb-3">
                <span className="px-2 py-0.5 border border-white/20 rounded-full text-[8px] sm:text-[9px] font-bold uppercase tracking-widest text-red-500">
                  {project.category}
                </span>
                <span className="font-mono text-[9px] sm:text-[10px] text-gray-500">{project.year}</span>
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl md:text-4xl font-black uppercase leading-[0.9] mb-2 md:mb-4 group-hover:text-red-500 transition-colors duration-300">
                  {project.title}
                <SnowCaps /></h3>
                <p className="text-[11px] sm:text-xs md:text-sm text-gray-400 leading-relaxed line-clamp-3 md:line-clamp-4">
                  {project.description}
                </p>
              </div>

              <div className="border-t border-white/10 pt-3 flex justify-between items-center">
                {project.slug && (
                  <button
                    onClick={() => handleProjectClick(project)}
                    className="slant-action flex items-center gap-1.5 px-3 py-2 bg-white text-black hover:bg-red-600 hover:text-white transition-colors text-[9px] sm:text-[10px] font-black uppercase tracking-widest"
                  >
                    View Case Study <ChevronRight size={12} />
                  </button>
                )}

                <button
                  onClick={(e) => openInspect(e, project)}
                  className="slant-action px-2 py-1.5 border border-white/10 bg-white/5 hover:bg-red-600 hover:border-red-600 text-[8px] sm:text-[9px] font-mono font-bold text-zinc-400 hover:text-white transition-all duration-300 uppercase tracking-widest flex items-center gap-1.5"
                >
                  <Layers size={10} />
                  Inspect
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* Archive Bridge Card */}
        <div className="project-card relative flex-shrink-0 snap-start mr-4 sm:mr-8 md:mr-16 border-2 border-dashed border-white/10 bg-zinc-950/40 group origin-bottom-left will-change-transform hover:border-red-600/50 transition-[border-color] duration-500
          w-[80vw] sm:w-[42vw] md:w-[32vw]
          h-[58vh] sm:h-[62vh] md:h-[64vh]
          flex flex-col items-center justify-center"
        >
          <div className="flex flex-col items-center text-center p-6 sm:p-8">
            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full border border-white/10 flex items-center justify-center mb-6 group-hover:bg-red-600 group-hover:border-red-600 transition-all duration-500">
              <Layers size={26} className="text-gray-500 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter mb-2">Full Archive<SnowCaps /></h3>
            <p className="text-[10px] font-mono text-gray-500 uppercase tracking-[0.15em] mb-8 max-w-[200px] leading-relaxed">
              Complete system directory // 12+ Modules
            </p>
            <button
              onClick={() => router.push('/archive')}
              className="slant-action w-full py-3 bg-white text-black text-[10px] font-black uppercase tracking-[0.25em] hover:bg-red-600 hover:text-white transition-all group-hover:scale-105 active:scale-95 shadow-xl"
            >
              Explore All
            </button>
          </div>
        </div>

        <div className="w-[8vw] md:w-[10vw] flex-shrink-0" />
      </div>

      <style>{`
        .stroke-text { -webkit-text-stroke: 1px white; color: transparent; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.1); border-radius: 10px; }
      `}</style>

      {/* --- TELEMETRY OVERLAY MODAL --- */}
      {inspectProject && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center p-4 md:p-10 bg-black/90 backdrop-blur-md animate-in fade-in duration-300"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setInspectProject(null); }}
        >
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="project-dialog-title" className="relative w-full max-w-4xl bg-zinc-900 border border-white/20 shadow-2xl overflow-hidden rounded-sm flex flex-col md:flex-row h-[80vh] md:h-auto max-h-[90vh] pointer-events-auto">

            <div className="absolute top-0 left-0 w-full h-1 bg-red-600 z-30"></div>

            <div className="w-full md:w-1/3 bg-black relative border-b md:border-b-0 md:border-r border-white/10 overflow-hidden min-h-[200px]">
              {inspectProject.bgImage && (
                <Image
                  src={inspectProject.bgImage}
                  alt={inspectProject.title}
                  fill
                  sizes="(max-width: 767px) 100vw, 33vw"
                  className="w-full h-full object-cover opacity-40 grayscale"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 to-transparent"></div>
              <div className="absolute bottom-6 left-6">
                <span className="text-[10px] font-mono font-bold text-red-500 uppercase tracking-widest mb-2 block">TELEMETRY_STREAM</span>
                <h4 id="project-dialog-title" className="text-3xl font-black italic text-white uppercase leading-none">{inspectProject.title}<SnowCaps /></h4>
              </div>
            </div>

            <div className="flex-1 p-6 md:p-10 flex flex-col overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h5 className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-1">SYSTEM_ARCHITECTURE</h5>
                  <p className="text-sm font-medium text-white/80">{inspectProject.category}</p>
                </div>
                <button
                  ref={closeButtonRef}
                  onClick={() => setInspectProject(null)}
                  aria-label="Close project details"
                  className="slant-action px-3 py-2 border border-white/10 text-zinc-500 hover:text-white font-mono text-xs uppercase tracking-widest flex items-center gap-2"
                >
                  [ CLOSE_X ]
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                <div className="space-y-6">
                  <div>
                    <h6 className="text-[9px] font-mono font-bold text-red-500 uppercase tracking-widest mb-2">RAW_SPECIFICATIONS</h6>
                    <div className="space-y-1 font-mono text-[11px] text-zinc-400">
                      <p className="flex justify-between border-b border-white/5 pb-1"><span>UID:</span> <span className="text-white">PROJECT_{inspectProject.id}</span></p>
                      <p className="flex justify-between border-b border-white/5 pb-1"><span>YEAR:</span> <span className="text-white">{inspectProject.year}</span></p>
                      <p className="flex justify-between border-b border-white/5 pb-1"><span>STATUS:</span> <span className="text-green-500">LIVE_OPTIMIZED</span></p>
                      <p className="flex justify-between border-b border-white/5 pb-1"><span>SLUG:</span> <span className="text-white">/{inspectProject.slug}</span></p>
                    </div>
                  </div>

                  <div>
                    <h6 className="text-[9px] font-mono font-bold text-red-500 uppercase tracking-widest mb-2">CORE_LOGIC_SUMMARY</h6>
                    <p className="text-xs text-zinc-400 leading-relaxed italic">
                      &quot;{inspectProject.description}&quot;
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-black/40 p-4 border border-white/5 rounded-sm">
                    <h6 className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-3">SYSTEM_LOG</h6>
                    <div className="space-y-2 font-mono text-[9px] text-zinc-500">
                      <p className="flex gap-3 text-zinc-400">
                        <span className="text-red-500">[00:01:24]</span>
                        <span>PERCEPTION_NODES_ACTIVE</span>
                      </p>
                      <p className="flex gap-3">
                        <span className="text-green-500">[00:01:25]</span>
                        <span>DEDUCTIVE_REASONING_SYNCED</span>
                      </p>
                      <p className="flex gap-3 text-zinc-600">
                        <span className="text-zinc-600">[00:01:27]</span>
                        <span>TELEMETRY_BUFFER_FULL</span>
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (inspectProject.slug) router.push(`/projects/${inspectProject.slug}`);
                      setInspectProject(null);
                    }}
                    className="slant-action w-full py-4 bg-white text-black text-center text-[10px] font-black uppercase tracking-[0.4em] hover:bg-red-600 hover:text-white transition-all duration-300 block"
                  >
                    Enter_Deep_Dive
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>

  );
}
