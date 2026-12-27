"use client";

import { useEffect, useRef } from "react";
import { dropClump, onPointer, stillFor } from "./pointer";

type Point = { x: number; y: number };
type Glyph = { char: string; x: number; baseline: number; width: number; font: string; size: number };
// `kept` is how much snow is left at each point: 1 when untouched, 0 where it was just brushed off.
type Ledge = { points: Point[]; depth: number; kept: Float32Array; touchedAt: number };

const MIN_SIZE = 14;
const GROW_MS = 2400;
const SETTLE_DELAY_MS = 1600; // bare time after a brush, before new snow settles
const SETTLE_MS = 5200;
const STEP_MS = 95; // snow gathers slowly, so a few repaints a second look the same as sixty
const SOLID = 128;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// A small, smooth, repeatable wobble so the snow never looks machine-made.
const wobble = (x: number, seed: number) =>
  Math.sin(x * 0.11 + seed) * 0.5 + Math.sin(x * 0.047 + seed * 2.3) * 0.35 + Math.sin(x * 0.23 + seed * 5.1) * 0.15;

/** The slant, scale and rotation the page applies to an element, parents included. */
function pageTransform(element: HTMLElement) {
  let matrix = new DOMMatrix();
  for (let el: HTMLElement | null = element; el; el = el.parentElement) {
    const { transform } = getComputedStyle(el);
    if (transform !== "none") matrix = new DOMMatrix(transform).multiply(matrix);
  }
  return matrix;
}

/** Where the browser placed each letter, in the heading's own coordinates. */
function readGlyphs(heading: HTMLElement, matrix: DOMMatrix, ctx: CanvasRenderingContext2D): Glyph[] {
  const { a, b, c, d } = matrix;
  const det = a * d - b * c;
  const spread = Math.abs(a * d) - Math.abs(b * c);
  if (Math.abs(det) < 0.01 || Math.abs(spread) < 0.01) return [];
  const box = heading.getBoundingClientRect();
  const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const range = document.createRange();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const glyphs: Glyph[] = [];

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    // A word that keeps retyping itself stays clear, or snow would hang where a letter just was.
    if (!parent || parent.closest("[data-no-snow]")) continue;
    const style = getComputedStyle(parent);
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.font = font;
    const ascent = ctx.measureText("H").fontBoundingBoxAscent;
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      // Letters and digits only: a blinking cursor or an emoji should stay clear.
      if (!/[\p{L}\p{N}&]/u.test(text[i])) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      // The middle of a box survives any slant or rotation, so undo the transform from there.
      const dx = rect.left + rect.width / 2 - centre.x;
      const dy = rect.top + rect.height / 2 - centre.y;
      const width = (rect.width * Math.abs(d) - rect.height * Math.abs(c)) / spread;
      const height = (rect.height * Math.abs(a) - rect.width * Math.abs(b)) / spread;
      const x = (dx * d - dy * c) / det + heading.offsetWidth / 2 - width / 2;
      const y = (dy * a - dx * b) / det + heading.offsetHeight / 2 - height / 2;
      const char = style.textTransform === "uppercase" ? text[i].toUpperCase() : style.textTransform === "lowercase" ? text[i].toLowerCase() : text[i];
      glyphs.push({ char, x, baseline: y + ascent, width, font, size: parseFloat(style.fontSize) });
    }
  }
  return glyphs;
}

/** Every stretch of letter edge that faces the sky and is flat enough to hold snow. */
function findLedges(ctx: CanvasRenderingContext2D, width: number, height: number, size: number) {
  const pixels = new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer);
  const solid = (x: number, y: number) => y >= 0 && pixels[y * width + x] >>> 24 >= SOLID;
  const headroom = Math.max(2, Math.round(size * 0.05));
  const finished: Point[][] = [];
  let open: Point[][] = [];

  for (let x = 0; x < width; x++) {
    const next: Point[][] = [];
    for (let y = 1; y < height; y++) {
      if (!solid(x, y) || solid(x, y - 1)) continue;
      let clear = true;
      for (let up = 2; up <= headroom && clear; up++) clear = !solid(x, y - up);
      if (!clear) continue;
      const index = open.findIndex((ledge) => {
        const back = ledge[Math.max(0, ledge.length - 5)];
        return Math.abs(ledge[ledge.length - 1].y - y) <= 3 && Math.abs(back.y - y) / (x - back.x) <= 1.05;
      });
      const ledge = index >= 0 ? open.splice(index, 1)[0] : [];
      ledge.push({ x, y });
      next.push(ledge);
    }
    finished.push(...open);
    open = next;
  }
  finished.push(...open);

  const roomAbove = (ledge: Point[]) => {
    const limit = Math.round(size * 0.4);
    const gaps = ledge.filter((_, i) => i % 4 === 0).map(({ x, y }) => {
      let gap = 1;
      while (gap < limit && !solid(x, y - gap)) gap++;
      return gap;
    });
    return gaps.sort((p, q) => p - q)[Math.floor(gaps.length * 0.25)];
  };
  return finished.filter((ledge) => ledge.length >= size * 0.07).map((points) => ({ points, room: roomAbove(points) }));
}

// The same ledge keeps its key when the words around it change.
const ledgeKey = (points: Point[]) => `${points[0].x},${points[0].y},${points.length}`;

function trace(path: Path2D, line: Point[], move: boolean) {
  if (move) path.moveTo(line[0].x, line[0].y);
  else path.lineTo(line[0].x, line[0].y);
  for (let i = 1; i < line.length; i++) path.quadraticCurveTo(line[i - 1].x, line[i - 1].y, (line[i - 1].x + line[i].x) / 2, (line[i - 1].y + line[i].y) / 2);
  path.lineTo(line[line.length - 1].x, line[line.length - 1].y);
}

function drawSnow(ctx: CanvasRenderingContext2D, ledges: Ledge[], size: number, grow: number, onLight: boolean) {
  const step = Math.max(1, Math.round(size / 45));
  const everything = new Path2D();
  const undersides = new Path2D();
  const caps: { shape: Path2D; highest: number; lowest: number }[] = [];

  ledges.forEach(({ points, depth, kept }, index) => {
    if (depth * grow < 0.35) return;
    const last = points.length - 1;
    const seed = index * 1.7 + points[0].x * 0.01;
    const overhang = Math.min(depth * 0.3, size * 0.02);
    const drape = Math.min(size * 0.02, depth * 0.35);
    let top: Point[] = [];
    let bottom: Point[] = [];

    const finish = () => {
      if (top.length > 1) {
        const shape = new Path2D();
        trace(shape, top, true);
        trace(shape, [...bottom].reverse(), false);
        shape.closePath();
        everything.addPath(shape);
        trace(undersides, bottom, true);
        caps.push({ shape, highest: Math.min(...top.map((p) => p.y)), lowest: Math.max(...bottom.map((p) => p.y)) });
      }
      top = [];
      bottom = [];
    };

    for (let i = 0; ; i = Math.min(last, i + step)) {
      const amount = kept[i] * grow;
      if (amount < 0.06) {
        finish();
      } else {
        const t = last ? i / last : 0;
        const from = points[Math.max(0, i - 5)];
        const to = points[Math.min(last, i + 5)];
        const slope = to.x === from.x ? 0 : Math.abs((to.y - from.y) / (to.x - from.x));
        const y = (from.y + points[i].y + to.y) / 3;
        const x = points[i].x + (t - 0.5) * 2 * overhang;
        // Rounded shoulders of a fixed width, so long ledges stay level instead of turning into domes.
        const edge = Math.min(i, last - i) / Math.max(1, Math.min(last / 2, depth * 1.5));
        const shoulder = Math.sqrt(1 - (1 - Math.min(1, edge)) ** 2);
        const lump = 1 + wobble(points[i].x * (100 / size), seed) * 0.16;
        top.push({ x, y: y - depth * amount * shoulder * lump * (1 - Math.min(slope, 1) * 0.4) });
        bottom.push({ x, y: y + drape * amount * (0.9 + wobble(points[i].x * (240 / size), seed + 3) * 0.8) * (0.3 + shoulder * 0.7) });
      }
      if (i === last) break;
    }
    finish();
  });
  if (!caps.length) return;

  // One soft shadow for the whole heading: shadows are the slow part, so they are drawn once, not per letter.
  ctx.save();
  ctx.shadowColor = "rgba(58, 92, 132, 0.5)";
  ctx.shadowBlur = size * 0.03;
  ctx.shadowOffsetY = size * 0.01;
  ctx.fillStyle = "#eef5fc";
  ctx.fill(everything);
  ctx.restore();
  for (const { shape, highest, lowest } of caps) {
    const fill = ctx.createLinearGradient(0, highest, 0, lowest);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(0.5, onLight ? "#eef5fc" : "#f8fbff");
    fill.addColorStop(1, onLight ? "#a3c1dd" : "#c4d8ea");
    ctx.fillStyle = fill;
    ctx.fill(shape);
  }
  ctx.strokeStyle = onLight ? "rgba(74, 112, 154, 0.6)" : "rgba(120, 156, 192, 0.45)";
  ctx.lineWidth = size * 0.009;
  ctx.stroke(undersides);
}

/** Snow for the heading it is placed in. It settles on the real letter shapes, and the pointer brushes it off. */
export default function SnowCaps() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const heading = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    const mask = document.createElement("canvas");
    const maskCtx = mask.getContext("2d", { willReadFrequently: true });
    if (!canvas || !heading || !ctx || !maskCtx) return;
    if (getComputedStyle(heading).position === "static") heading.style.position = "relative";

    let frame = 0;
    let timer = 0;
    let pause = 0;
    let startedAt: number | null = null;
    let settled = new Map<string, Ledge>();
    let visible = false;
    let stale = true;
    let waiting = Boolean(document.querySelector(".site-loader"));
    let grown = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let wake: (() => void) | null = null;
    let brush: ((x: number, y: number, dx: number) => void) | null = null;

    const build = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(pause);
      frame = 0;
      const matrix = pageTransform(heading);
      const glyphs = readGlyphs(heading, matrix, maskCtx);
      if (!glyphs.length) return ctx.clearRect(0, 0, canvas.width, canvas.height);
      stale = false;

      const size = Math.max(...glyphs.map((g) => g.size));
      // On tiny labels snow only blurs the words.
      if (size < MIN_SIZE) return;
      const pad = size * 0.22;
      const left = Math.min(...glyphs.map((g) => g.x)) - pad;
      const top = Math.min(...glyphs.map((g) => g.baseline - g.size * 0.8)) - pad;
      const width = Math.max(...glyphs.map((g) => g.x + g.width)) + pad - left;
      const height = Math.max(...glyphs.map((g) => g.baseline + g.size * 0.25)) + pad - top;

      // Small text is examined enlarged, so its ledges are as clear as those of large text.
      const zoom = Math.min(clamp(96 / size, 0.3, 6), Math.sqrt(260_000 / (width * height)));
      const turn = Math.round(Math.atan2(matrix.b, matrix.a) / (Math.PI / 2));
      const sideways = Math.abs(turn) % 2 === 1;
      mask.width = Math.ceil((sideways ? height : width) * zoom);
      mask.height = Math.ceil((sideways ? width : height) * zoom);
      // Snow falls down the screen, so a heading that is turned on its side is examined that way too.
      const upright = new DOMMatrix().translate(mask.width / 2, mask.height / 2).rotate(turn * 90).scale(zoom).translate(-left - width / 2, -top - height / 2);
      maskCtx.setTransform(upright);
      for (const glyph of glyphs) {
        maskCtx.font = glyph.font;
        maskCtx.fillText(glyph.char, glyph.x, glyph.baseline);
      }
      maskCtx.setTransform(1, 0, 0, 1, 0, 0);

      const scaled = size * zoom;
      const small = clamp((40 - size) / 26, 0, 1);
      const base = scaled * (0.082 + small * 0.045);
      const lineTops = glyphs.map((g) => ({ from: (g.x - left) * zoom, to: (g.x + g.width - left) * zoom, y: (g.baseline - g.size * 0.73 - top) * zoom, bottom: (g.baseline - top) * zoom }));
      const ledges: Ledge[] = [];
      for (const { points, room } of findLedges(maskCtx, mask.width, mask.height, scaled)) {
        const middle = points[Math.floor(points.length / 2)];
        const line = sideways ? undefined : lineTops.find((l) => middle.x >= l.from && middle.x <= l.to && middle.y >= l.y - scaled * 0.12 && middle.y <= l.bottom);
        const inner = Boolean(line && middle.y > line.y + scaled * 0.24);
        if (inner && size < 18) continue;
        const depth = Math.min(base * (inner ? 0.62 : 1), points.length * 0.32, room * 0.7);
        const same = settled.get(ledgeKey(points));
        ledges.push({ points, depth, kept: same?.kept ?? new Float32Array(points.length).fill(1), touchedAt: same?.touchedAt ?? 0 });
      }
      settled = new Map(ledges.map((ledge) => [ledgeKey(ledge.points), ledge]));

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      const toCanvas = new DOMMatrix().scale(ratio).translate(-left, -top).multiply(upright.inverse());
      const [r = 0, g = 0, b = 0] = getComputedStyle(heading).color.match(/[\d.]+/g)?.map(Number) ?? [];
      const onLight = r * 0.299 + g * 0.587 + b * 0.114 > 150;

      const paint = (grow: number) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(toCanvas);
        drawSnow(ctx, ledges, scaled, grow, onLight);
      };
      brush = (clientX, clientY, dx) => {
        const box = canvas.getBoundingClientRect();
        const reach = size * 0.3;
        if (clientX < box.left - reach || clientX > box.right + reach || clientY < box.top - reach || clientY > box.bottom + reach) return;
        // From the screen into the heading's own space, then into the space the ledges were found in.
        const now = pageTransform(heading);
        const det = now.a * now.d - now.b * now.c || 1;
        const offX = clientX - box.left - box.width / 2;
        const offY = clientY - box.top - box.height / 2;
        const spot = upright.transformPoint({
          x: (offX * now.d - offY * now.c) / det + left + width / 2,
          y: (offY * now.a - offX * now.b) / det + top + height / 2,
        });
        const radius = scaled * 0.34;
        const perUnit = box.width / mask.width;
        let touched = false;
        for (const ledge of ledges) {
          const { points, kept } = ledge;
          const ends = [points[0], points[points.length - 1]];
          if (spot.x < ends[0].x - radius || spot.x > ends[1].x + radius || spot.y < Math.min(ends[0].y, ends[1].y) - radius * 2 || spot.y > Math.max(ends[0].y, ends[1].y) + radius * 2) continue;
          for (let i = 0; i < points.length; i++) {
            const distance = Math.hypot(points[i].x - spot.x, points[i].y - spot.y) / radius;
            if (distance >= 1) continue;
            const left = clamp((distance - 0.55) / 0.45, 0, 1);
            if (kept[i] <= left + 0.02) continue;
            if (kept[i] > 0.5 && left < 0.5 && Math.random() < 9 / scaled) {
              dropClump({
                x: clientX + (points[i].x - spot.x) * perUnit,
                y: clientY + (points[i].y - spot.y) * perUnit,
                dx,
                size: clamp(ledge.depth * perUnit * (0.7 + Math.random() * 0.9), 3, 15),
              });
            }
            kept[i] = left;
            touched = true;
            ledge.touchedAt = performance.now();
          }
        }
        if (touched) settle();
      };

      // Text that rewrites itself keeps the snow it already has instead of starting over.
      startedAt ??= grown ? -Infinity : performance.now();
      const start = startedAt;
      let previous = performance.now();
      // Runs only while snow is gathering or settling back, then stops completely.
      const tick = (now: number) => {
        frame = 0;
        const t = clamp((now - start) / GROW_MS, 0, 1);
        const passed = Math.min(250, now - previous);
        previous = now;
        let busy = t < 1;
        for (const { kept, touchedAt } of ledges) {
          if (!touchedAt) continue;
          for (let i = 0; i < kept.length; i++) {
            if (kept[i] >= 1) continue;
            busy = true;
            if (now - touchedAt > SETTLE_DELAY_MS) kept[i] = Math.min(1, kept[i] + passed / SETTLE_MS);
          }
        }
        paint(1 - (1 - t) ** 3);
        if (t >= 1) grown = true;
        if (busy && visible) {
          pause = window.setTimeout(() => {
            frame = requestAnimationFrame(tick);
          }, STEP_MS);
        }
      };
      const settle = () => {
        if (frame) return;
        window.clearTimeout(pause);
        frame = requestAnimationFrame(tick);
      };
      wake = settle;
      settle();
    };

    const refresh = () => {
      stale = true;
      // A rebuild that is already on its way will pick up this change too.
      if (!visible || waiting || timer) return;
      const asked = performance.now();
      const buildWhenStill = () => {
        timer = 0;
        if (!visible) return;
        if (stillFor() < 110 && performance.now() - asked < 900) timer = window.setTimeout(buildWhenStill, 60);
        else build();
      };
      timer = window.setTimeout(buildWhenStill, 120);
    };

    // Only headings near the screen are worked out, and the snow gathers as each one comes into view.
    let stopPointer: (() => void) | null = null;
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        stopPointer?.();
        stopPointer = null;
        return;
      }
      stopPointer ??= onPointer(({ x, y, dx }) => brush?.(x, y, dx));
      if (stale) void document.fonts.ready.then(refresh);
      else wake?.();
    }, { rootMargin: "80px" });
    const resized = new ResizeObserver(refresh);
    const rewritten = new MutationObserver((changes) => {
      const isClear = (node: Node) => Boolean((node instanceof Element ? node : node.parentElement)?.closest("[data-no-snow]"));
      if (changes.some((change) => !isClear(change.target))) refresh();
    });
    // Nothing is drawn behind the loading screen; the snow starts to gather once the site opens.
    const open = () => {
      waiting = false;
      if (visible) refresh();
    };
    window.addEventListener("site-open", open, { once: true });
    onScreen.observe(heading);
    resized.observe(heading);
    rewritten.observe(heading, { characterData: true, childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(pause);
      window.removeEventListener("site-open", open);
      stopPointer?.();
      onScreen.disconnect();
      resized.disconnect();
      rewritten.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="snow-caps pointer-events-none absolute z-10 max-w-none" />;
}
