"use client";

import { useEffect, useRef } from "react";
import { onPointer, setClumpCatcher } from "./pointer";

type Flake = { x: number; y: number; vx: number; vy: number; size: number; speed: number; sway: number; phase: number; crystal: boolean; alpha: number };
type Clump = { x: number; y: number; vx: number; vy: number; size: number; life: number };

const REACH = 130; // how close the pointer has to be to push a flake
const MAX_CLUMPS = 90;
const FRAME_MS = 1000 / 30; // plenty for slow flakes, at half the work

function drawSprite(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(size / 2, size / 2);
    draw(ctx);
  }
  return canvas;
}

const softFlake = () =>
  drawSprite(32, (ctx) => {
    const glow = ctx.createRadialGradient(-2, -3, 1, 0, 0, 15);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.45, "rgba(231,240,249,1)");
    glow.addColorStop(0.75, "rgba(183,205,228,.7)");
    glow.addColorStop(1, "rgba(160,188,217,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-16, -16, 32, 32);
  });

const crystalFlake = () =>
  drawSprite(48, (ctx) => {
    ctx.strokeStyle = "#ffffff";
    ctx.shadowColor = "rgba(92,130,172,.95)";
    ctx.shadowBlur = 4;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let arm = 0; arm < 6; arm++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -19);
      ctx.moveTo(-6, -16);
      ctx.lineTo(0, -10);
      ctx.lineTo(6, -16);
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
  });

/** The whole site's falling snow on one canvas. It rests while the tab is hidden and never blocks a click. */
export default function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!canvas || !ctx || saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const soft = softFlake();
    const crystal = crystalFlake();
    let flakes: Flake[] = [];
    let clumps: Clump[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let restUntil = 0;

    const newFlake = (): Flake => {
      const near = Math.random() ** 2.2;
      const isCrystal = near > 0.4 && Math.random() < 0.5;
      const size = isCrystal ? 10 + near * 10 : 3 + near * 8;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        size,
        speed: 22 + near * 58,
        sway: 8 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        crystal: isCrystal,
        alpha: 0.55 + Math.min(0.45, size / 20),
      };
    };

    const resize = () => {
      const oldWidth = width;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      // Phone browsers resize while scrolling as their bars slide away; keep the flakes then.
      if (oldWidth === width) return;
      flakes = Array.from({ length: Math.min(110, Math.round((width * height) / 9500)) }, newFlake);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 4 || now < restUntil) return;
      const delta = Math.min(0.05, (now - last) / 1000);
      const calm = Math.exp(-2.2 * delta);
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.vx *= calm;
        flake.vy *= calm;
        flake.x += (Math.sin(now / 1400 + flake.phase) * flake.sway - 7 + flake.vx) * delta;
        flake.y += (flake.speed + flake.vy) * delta;
        if (flake.y > height + 20) {
          flake.y = -20;
          flake.x = Math.random() * width;
        }
        if (flake.x < -20) flake.x = width + 19;
        else if (flake.x > width + 20) flake.x = -19;
        ctx.globalAlpha = flake.alpha;
        if (flake.crystal) {
          const turn = now / 3200 + flake.phase;
          const cos = Math.cos(turn);
          const sin = Math.sin(turn);
          ctx.setTransform(cos, sin, -sin, cos, flake.x, flake.y);
          ctx.drawImage(crystal, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          ctx.drawImage(soft, flake.x - flake.size / 2, flake.y - flake.size / 2, flake.size, flake.size);
        }
      }

      if (clumps.length) {
        for (const clump of clumps) {
          clump.vy += 620 * delta;
          clump.x += clump.vx * delta;
          clump.y += clump.vy * delta;
          clump.life -= delta;
          ctx.globalAlpha = Math.max(0, Math.min(1, clump.life * 2.2));
          ctx.drawImage(soft, clump.x - clump.size / 2, clump.y - clump.size / 2, clump.size, clump.size);
        }
        clumps = clumps.filter((clump) => clump.life > 0 && clump.y < height + 20);
      }
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const stopPointer = onPointer(({ x, y, dx, dy }) => {
      for (const flake of flakes) {
        const offX = flake.x - x;
        const offY = flake.y - y;
        const distance = Math.hypot(offX, offY);
        if (distance > REACH) continue;
        // Pushed away from the pointer, and carried a little in the direction it moves.
        const push = (1 - distance / REACH) ** 2;
        const away = 130 / Math.max(distance, 12);
        flake.vx = Math.max(-420, Math.min(420, flake.vx + (offX * away + dx * 7) * push));
        flake.vy = Math.max(-320, Math.min(320, flake.vy + (offY * away + dy * 5) * push));
      }
    });
    setClumpCatcher(({ x, y, dx, size }) => {
      if (clumps.length >= MAX_CLUMPS) return;
      clumps.push({ x, y, vx: Math.max(-160, Math.min(160, dx * 5)) + (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 60, size, life: 0.9 + Math.random() * 0.5 });
    });

    // On phones the flakes hold still while the page moves, which keeps scrolling smooth.
    const rest = () => {
      restUntil = performance.now() + 140;
    };
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isTouch) window.addEventListener("scroll", rest, { passive: true });
    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      stopPointer();
      setClumpCatcher(null);
      window.removeEventListener("scroll", rest);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] h-full w-full motion-reduce:hidden" />;
}
