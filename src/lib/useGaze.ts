import { useEffect, useRef, useState } from "react";
import { classify, type Calibration, type Tracker } from "./tracker";
import type { Board, Dir, Settings } from "./boards";

export type GazeView = {
  active: Dir | null;
  progress: number;
  cue: string;
  cueWarn: boolean;
  status: "keyboard" | "tracking" | "noface";
  dot: { x: number; y: number } | null;
};

type Opts = {
  tracker: Tracker | null;
  calib: Calibration | null;
  settings: Settings;
  board: Board;
  atHome: boolean;
  paused: boolean;
  simDir: React.RefObject<Dir | null>;
  onSelect: (d: Dir) => void;
  onBack: () => void;
};

const IDLE: GazeView = { active: null, progress: 0, cue: "", cueWarn: false, status: "keyboard", dot: null };

/** Turns raw gaze readings into dwell/blink selections, once per animation frame. */
export function useGaze(o: Opts) {
  const [view, setView] = useState<GazeView>(IDLE);
  const opts = useRef(o);
  opts.current = o;

  const s = useRef({
    curDir: null as Dir | null, dirSince: 0, armed: true, centerSince: 0,
    closedSince: null as number | null, backFired: false, pending: null as Dir | null,
  });

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const { tracker, calib, settings, board, atHome, paused, simDir, onSelect, onBack } = opts.current;
      const st = s.current;
      const now = performance.now();
      const status: GazeView["status"] = !tracker ? "keyboard" : tracker.faceVisible ? "tracking" : "noface";
      const backHint = atHome ? "" : `Close your eyes for ${(settings.backMs / 1000).toFixed(1)} seconds to go back`;
      const out = (v: Partial<GazeView>) => setView((prev) => {
        const next = { ...IDLE, status, ...v };
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
      });

      if (paused) return out({ cue: "" });

      let dir: Dir | null = null;
      let dot: GazeView["dot"] = null;
      if (simDir.current) {
        dir = simDir.current;
      } else if (tracker?.feat && calib) {
        if (tracker.blink > calib.closedThr) {
          if (st.closedSince === null) {
            st.closedSince = now;
            st.pending = st.armed && st.curDir && now - st.dirSince >= 400 ? st.curDir : null;
          }
          if (!st.backFired && now - st.closedSince >= settings.backMs) {
            st.backFired = true; st.pending = null; onBack();
          }
          return out({ cue: "Eyes closed" });
        }
        if (st.closedSince !== null) {
          const held = now - st.closedSince;
          st.closedSince = null;
          if (!st.backFired && settings.mode === "blink" && st.pending && held >= 350) {
            st.armed = false; onSelect(st.pending);
          }
          st.backFired = false; st.pending = null; st.dirSince = now;
        }
        const r = classify(tracker.feat, calib, settings.sensitivity);
        if (r.lost) return out({ cue: "Your position changed. Do the eye setup again.", cueWarn: true });
        dir = r.dir;
        dot = r.dot;
      } else if (tracker) {
        return out({ cue: calib ? "Move into the camera's view" : "Calibrate to begin", cueWarn: true });
      }

      const d = dir && board[dir] ? dir : null;
      if (!st.armed) {
        if (d === null) { st.centerSince ||= now; if (now - st.centerSince > 250) st.armed = true; }
        else st.centerSince = 0;
      }
      if (d !== st.curDir) { st.curDir = d; st.dirSince = now; }
      if (!st.armed) return out({ cue: "Look back to the middle", cueWarn: true, dot });
      if (!d) return out({ cue: tracker ? backHint : backHint || "Hold an arrow key to look at a tile", dot });

      const held = now - st.dirSince;
      if (settings.mode === "dwell") {
        const p = Math.min(1, held / settings.dwellMs);
        out({ active: d, progress: +p.toFixed(3), cue: backHint, dot });
        if (p >= 1) { st.armed = false; onSelect(d); }
      } else {
        out({ active: d, progress: Math.min(1, held / 400), cue: held >= 400 ? "Close your eyes briefly to choose" : backHint, dot });
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /** Require a return to the middle before the next pick (after a click or key press). */
  const disarm = () => { s.current.armed = false; s.current.centerSince = 0; };
  return { view, disarm, current: s.current };
}
