"use client";

import { useEffect, useRef, useState } from "react";
import LoaderFlag from "./LoaderFlag";

const TILE_COUNT = 160;
const FLAG_CYCLE_MS = 1760; // one full wave of the flag
const MAX_WAIT_MS = 5000; // open the site even if something is still loading

const FLAG_FADE_MS = 500;
const TILE_WIPE_MS = 150;
const TILE_SPREAD_MS = 700;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const pageLoaded = () =>
  new Promise<void>((resolve) => {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", () => resolve(), { once: true });
  });

export default function SiteLoader({ onComplete }: { onComplete: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [canReveal, setCanReveal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // globals.css sets overflow-x on <html>, so locking <body> would not stop the page scrolling.
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";

    void Promise.all([
      Promise.race([pageLoaded(), wait(MAX_WAIT_MS)]),
      wait(prefersReducedMotion() ? 0 : FLAG_CYCLE_MS),
    ]).then(() => {
      if (!cancelled) setCanReveal(true);
    });

    return () => {
      cancelled = true;
      html.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const loader = root.current;
    if (!canReveal || !loader) return;
    if (prefersReducedMotion()) {
      onComplete();
      return;
    }

    const flag = loader.querySelector(".loader-flag");
    const tiles = Array.from(loader.querySelectorAll(".loader-tile"))
      .map((tile) => ({ tile, order: Math.random() }))
      .sort((a, b) => a.order - b.order);

    // Flag fades, then the tiles wipe upwards one by one in random order.
    const animations = tiles.map(({ tile }, index) =>
      tile.animate(
        { clipPath: ["polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)"] },
        {
          delay: FLAG_FADE_MS + (TILE_SPREAD_MS * index) / (tiles.length - 1),
          duration: TILE_WIPE_MS,
          easing: "ease-out",
          fill: "forwards",
        },
      ),
    );
    animations.push(
      loader.animate({ backgroundColor: ["transparent", "transparent"] }, { delay: FLAG_FADE_MS, duration: 1, fill: "forwards" }),
    );
    if (flag) animations.push(flag.animate({ opacity: [1, 0] }, { duration: FLAG_FADE_MS, easing: "ease-out", fill: "forwards" }));

    let cancelled = false;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) onComplete();
    });

    return () => {
      cancelled = true;
      animations.forEach((animation) => animation.cancel());
    };
  }, [canReveal, onComplete]);

  return (
    <div ref={root} className="site-loader" data-lenis-prevent>
      <noscript>
        <style>{".site-loader{display:none}"}</style>
      </noscript>
      <span className="sr-only" role="status">Loading Rahul’s portfolio</span>
      <div className="loader-tiles" aria-hidden="true">
        {Array.from({ length: TILE_COUNT }, (_, index) => <div className="loader-tile" key={index} />)}
      </div>
      <LoaderFlag />
    </div>
  );
}
