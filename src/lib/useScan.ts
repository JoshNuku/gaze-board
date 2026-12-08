import { useEffect, useRef, useState } from "react";
import type { Features, Tracker } from "./tracker";

/**
 * Per-person setup for the simple board.
 * `thr` separates open from closed eyes. `gaze`, when the eyes' direction was clear enough,
 * holds where the eyes point for the middle (index 0) and each of the four boxes (1–4).
 */
export type BlinkCalib = {
  v: 1 | 2; thr: number; weak: boolean;
  /**
   * Full: means for the middle and boxes 1–4. Columns (`cols`): when up and down can't be told
   * apart, means for the middle, the left column and the right column.
   */
  gaze?: { means: Features[]; spread: number[]; cols?: boolean };
  gazeWeak?: boolean;
};
export const isBlinkCalib = (c: unknown): c is BlinkCalib => [1, 2].includes((c as BlinkCalib)?.v);

const quantile = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

export function buildBlinkCalib(open: number[], closed: number[], gaze?: Features[][]): BlinkCalib {
  const openHi = quantile(open, 0.95);
  const closedMid = quantile(closed, 0.5);
  const c: BlinkCalib = { v: 2, thr: Math.min(0.9, Math.max(0.3, openHi + (closedMid - openHi) * 0.5)), weak: closedMid - openHi < 0.15 };
  if (gaze && gaze.every((rows) => rows.length >= 8)) {
    const floors = [0.02, 0.02, 0.008, 0.008];
    const means = gaze.map((rows) => rows[0].map((_, i) => quantile(rows.map((r) => r[i]), 0.5)));
    const vars = gaze.map((rows, k) => means[k].map((mu, i) => quantile(rows.map((r) => (r[i] - mu) ** 2), 0.5)));
    const spread = means[0].map((_, i) => Math.max(Math.sqrt(vars.reduce((a, v) => a + v[i], 0) / vars.length) * 1.5, floors[i]));
    const sep = (a: Features, b: Features) => Math.sqrt(a.reduce((s, x, i) => s + ((x - b[i]) / spread[i]) ** 2, 0));
    // Every box must stand apart from the middle and from each other, or steering would mislead.
    let minSep = Infinity;
    for (let a = 0; a < means.length; a++) for (let b = a + 1; b < means.length; b++) minSep = Math.min(minSep, sep(means[a], means[b]));
    if (minSep >= 2.5) c.gaze = { means, spread };
    else {
      // Webcams read left/right far better than up/down. If only left/right is clear, steer by column.
      const avg = (a: Features, b: Features) => a.map((x, i) => (x + b[i]) / 2) as Features;
      const left = avg(means[1], means[3]), right = avg(means[2], means[4]);
      if (sep(left, right) >= 2.5 && sep(left, means[0]) >= 1.5 && sep(right, means[0]) >= 1.5) c.gaze = { means: [means[0], left, right], spread, cols: true };
      else c.gazeWeak = true;
    }
  }
  return c;
}

/**
 * Where the eyes point: a box (0–3), or in column mode a column (0 left, 1 right).
 * Null for the middle, or when two targets are too close to call.
 */
export function gazeBox(f: Features, g: NonNullable<BlinkCalib["gaze"]>, sensitivity: number) {
  const d = g.means.map((m) => Math.sqrt(m.reduce((s, x, i) => s + ((f[i] - x) / g.spread[i]) ** 2, 0)));
  if (Math.min(...d) > 14) return null; // posture changed: don't guess
  let best = 1, second = -1;
  for (let k = 2; k < d.length; k++) if (d[k] < d[best]) best = k;
  for (let k = 1; k < d.length; k++) if (k !== best && (second < 0 || d[k] < d[second])) second = k;
  if (d[best] >= d[0] * (0.6 + 0.45 * sensitivity)) return null;
  if (second > 0 && d[best] > d[second] * 0.8) return null; // between two boxes
  return best - 1;
}

/** The target most frames agreed on over the last `ms`, if they mostly agree. */
function steady(hist: { t: number; k: number | null }[], now: number, ms: number) {
  while (hist.length && now - hist[0].t > ms) hist.shift();
  if (hist.length < 6 || now - hist[0].t < ms * 0.75) return null;
  const n = new Map<number | null, number>();
  for (const h of hist) n.set(h.k, (n.get(h.k) ?? 0) + 1);
  let top: number | null = null, c = 0;
  for (const [k, v] of n) if (v > c) { top = k; c = v; }
  return c >= hist.length * 0.65 ? top : null;
}

export type ScanView = {
  lit: number;          // box currently lit, -1 while resting
  litProgress: number;  // 0..1 through this box's turn
  closing: number;      // 0..1 of the eyes-closed time needed to choose
  steered: boolean;     // the eyes are holding the light on this box
  status: "ok" | "noface" | "keyboard";
};

/**
 * Lights boxes one after another; looking at a box moves the light straight to it and holds it there.
 * Keeping the eyes closed for `closeMs` chooses the lit box. While the eyes are closed the light stays put.
 */
export function useScan(o: {
  tracker: Tracker | null; calib: BlinkCalib | null; count: number; scanMs: number; closeMs: number;
  gazeAssist: boolean; sensitivity: number;
  paused: boolean; simClosed: React.RefObject<boolean>; simBox?: React.RefObject<number | null>;
  onSelect: (i: number) => void; onLight?: (i: number) => void;
}) {
  const opts = useRef(o);
  opts.current = o;
  const [view, setView] = useState<ScanView>({ lit: -1, litProgress: 0, closing: 0, steered: false, status: "keyboard" });
  const st = useRef({
    last: 0, lit: -1, litSince: 0, closedSince: null as number | null, fired: false, restUntil: 0,
    openedAt: 0, gazeBox: null as number | null, hist: [] as { t: number; k: number | null }[],
  });

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const { tracker, calib, count, scanMs, closeMs, gazeAssist, sensitivity, paused, simClosed, simBox, onSelect, onLight } = opts.current;
      const s = st.current;
      const now = performance.now();
      const dt = s.last ? now - s.last : 0;
      s.last = now;
      const status: ScanView["status"] = !tracker ? "keyboard" : tracker.faceVisible ? "ok" : "noface";
      const push = (v: Omit<ScanView, "status">) => setView((p) =>
        p.lit === v.lit && p.status === status && p.steered === v.steered &&
        Math.abs(p.litProgress - v.litProgress) < 0.01 && Math.abs(p.closing - v.closing) < 0.01 ? p : { ...v, status });

      if (paused) { s.lit = -1; s.restUntil = now + 600; return push({ lit: -1, litProgress: 0, closing: 0, steered: false }); }
      if (status === "noface" && !simClosed.current) {
        s.litSince += dt; s.closedSince = null;
        return push({ lit: s.lit, litProgress: s.lit < 0 ? 0 : (now - s.litSince) / scanMs, closing: 0, steered: false });
      }

      const closed = simClosed.current || (!!tracker?.faceVisible && !!calib && tracker.blink > calib.thr);

      if (now < s.restUntil || (s.fired && closed)) {
        if (!closed) s.fired = false;
        s.lit = -1;
        return push({ lit: -1, litProgress: 0, closing: 0, steered: false });
      }
      s.fired = false;
      if (s.lit === -1) { s.lit = 0; s.litSince = now; onLight?.(0); }

      if (closed) {
        s.closedSince ??= now;
        const c = (now - s.closedSince) / closeMs;
        if (c >= 1) {
          onSelect(s.lit);
          s.fired = true; s.closedSince = null; s.lit = -1; s.restUntil = now + 2500;
          return push({ lit: -1, litProgress: 0, closing: 0, steered: false });
        }
        return push({ lit: s.lit, litProgress: Math.min(1, (now - s.litSince) / scanMs), closing: c, steered: s.gazeBox === s.lit });
      }
      if (s.closedSince !== null) {
        s.litSince += now - s.closedSince; // a normal blink: give back the time it took
        s.closedSince = null;
        s.openedAt = now;
      }

      // Eyes steer: a steady look at a box moves the light there and holds it.
      // In column mode a look left or right moves the light to that column; it then
      // alternates between the column's two boxes.
      let steered = false, col: number | null = null;
      const sim = simBox?.current ?? null;
      const cols = !!calib?.gaze?.cols && sim === null;
      let target: number | null = sim;
      if (sim === null) {
        const k = gazeAssist && calib?.gaze && tracker?.feat && now - s.openedAt > 300 ? gazeBox(tracker.feat, calib.gaze, sensitivity) : null;
        s.hist.push({ t: now, k });
        target = steady(s.hist, now, 550);
      } else s.hist.length = 0;
      s.gazeBox = cols ? null : target;
      if (cols) col = target;
      else if (target !== null && target < count) {
        if (s.lit !== target) { s.lit = target; onLight?.(target); }
        s.litSince = now;
        steered = true;
      }
      if (col !== null && s.lit % 2 !== col) { s.lit = col; s.litSince = now; onLight?.(col); }

      if (!steered && now - s.litSince >= scanMs) {
        s.lit = col !== null ? (s.lit + 2) % 4 : (s.lit + 1) % count;
        s.litSince = now; onLight?.(s.lit);
      }
      push({ lit: s.lit, litProgress: steered ? 0 : (now - s.litSince) / scanMs, closing: 0, steered });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Start again from the first box (after a click, or when the board changes). */
  const restart = (restMs = 1500) => { st.current.lit = -1; st.current.restUntil = performance.now() + restMs; };
  return { view, restart };
}
