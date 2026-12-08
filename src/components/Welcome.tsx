import { useEffect, useState } from "react";
import type { CameraError } from "../lib/tracker";
import { DEFAULT_SIMPLE } from "../lib/boards";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

const TONE = {
  say: ["var(--accent)", "bg-surface"], yes: ["var(--yes)", "bg-yes-soft"],
  no: ["var(--no)", "bg-no-soft"], alert: ["var(--alert)", "bg-alert-soft"],
} as const;

type Eye = "open" | "closed";
type Frame = { lit: number | null; status: string; eye: Eye; closing?: boolean; chosen?: boolean; ms: number };

// The demo: the light moves by itself, the eyes pull it to Water, closing the eyes says it.
// Then the same again for Yes.
const SCRIPT: Frame[] = [
  { lit: 0, status: "The light moves by itself", eye: "open", ms: 1400 },
  { lit: 1, status: "The light moves by itself", eye: "open", ms: 1400 },
  { lit: 2, status: "Looking at Water", eye: "open", ms: 1400 },
  { lit: 2, status: "Eyes closed", eye: "closed", closing: true, ms: 1100 },
  { lit: 2, status: "Said out loud", eye: "open", chosen: true, ms: 2600 },
  { lit: null, status: "The light moves by itself", eye: "open", ms: 500 },
  { lit: 3, status: "The light moves by itself", eye: "open", ms: 1400 },
  { lit: 0, status: "Looking at Yes", eye: "open", ms: 1400 },
  { lit: 0, status: "Eyes closed", eye: "closed", closing: true, ms: 1100 },
  { lit: 0, status: "Said out loud", eye: "open", chosen: true, ms: 2600 },
  { lit: null, status: "The light moves by itself", eye: "open", ms: 500 },
];
const STILL: Frame = SCRIPT[2];

function EyeGlyph({ eye }: { eye: Eye }) {
  if (eye === "open") return <Icon name="eye" className="size-4" />;
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M3 10c2.5 3.4 5.5 5 9 5s6.5-1.6 9-5M7 13.6 5.6 16M12 15v2.8M17 13.6l1.4 2.4" />
    </svg>
  );
}

/** A self-playing miniature of the real four-box board. */
function MiniScan() {
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setI((n) => (n + 1) % SCRIPT.length), SCRIPT[i].ms);
    return () => clearTimeout(t);
  }, [i, reduced]);

  const f = reduced ? STILL : SCRIPT[i];
  const said = f.chosen && f.lit !== null ? DEFAULT_SIMPLE[f.lit].say : "";

  return (
    <div aria-hidden="true" className="relative flex h-full flex-col rounded-[32px] bg-surface-2 p-3 ring-1 ring-line sm:p-4 dark:bg-surface/40">
      <div className="flex items-center justify-between gap-3 px-1.5 pb-3 pt-0.5">
        <span className="hidden text-[clamp(14px,1.3vw,17px)] font-bold tracking-[-0.015em] sm:inline">Close your eyes to choose</span>
        <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold sm:text-[13px] ${f.eye === "closed" ? "bg-ink text-canvas" : "bg-surface text-ink-2"}`}>
          <EyeGlyph eye={f.eye} />
          {f.status}
        </span>
      </div>

      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-2 sm:gap-2.5">
        {DEFAULT_SIMPLE.map((t, n) => {
          const [tone, bg] = TONE[t.tone ?? "say"];
          const on = f.lit === n;
          const picked = on && f.chosen;
          return (
            <div key={t.label}
              className={`flex flex-col items-center justify-center gap-2 rounded-[20px] px-2 text-center transition-[transform,box-shadow,opacity] duration-300 ${picked ? "" : bg} ${on ? "z-10 scale-[1.03]" : f.lit !== null ? "opacity-55" : ""}`}
              style={{ backgroundColor: picked ? tone : undefined, boxShadow: on ? `0 0 0 3px ${tone}, 0 16px 30px -18px ${tone}` : undefined }}>
              <span className="relative aspect-square w-[clamp(38px,4.4vw,60px)]" style={{ color: picked ? "var(--surface)" : tone }}>
                <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90 fill-none stroke-current" strokeWidth={7}>
                  <circle cx="50" cy="50" r="44" className="opacity-20" />
                  <circle cx="50" cy="50" r="44" strokeLinecap="round" strokeDasharray={277}
                    style={{ strokeDashoffset: on && (f.closing || f.chosen) ? 0 : 277, transition: on && f.closing ? "stroke-dashoffset 1.05s linear" : "none" }} />
                </svg>
                <Icon name={t.icon} className="absolute inset-0 m-auto size-[46%]" />
              </span>
              <span className={`text-[clamp(15px,1.9vw,26px)] font-extrabold leading-tight tracking-[-0.025em] ${picked ? "text-surface" : ""}`}>{t.label}</span>
            </div>
          );
        })}
      </div>

      {said && (
        <div key={said} className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex animate-rise justify-center px-6">
          <span className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[clamp(14px,1.3vw,17px)] font-bold text-canvas shadow-lg">
            <Icon name="chat" className="size-4 shrink-0" />
            “{said}”
          </span>
        </div>
      )}
    </div>
  );
}

const ERRORS: Record<CameraError["kind"], [string, string]> = {
  insecure: ["Open Gaze Board from its local address",
    "Browsers only allow the camera on a secure page. Run “npm run dev” in the gaze-board folder and open http://localhost:5199, rather than opening the file directly."],
  denied: ["Camera access is blocked",
    "Select the camera icon in the address bar and choose Allow. On Windows, also check Settings › Privacy & security › Camera, and turn on access for your browser."],
  missing: ["No camera found", "Connect a webcam, then try again."],
  busy: ["The camera is in use", "Another app, such as Teams, Zoom or the Camera app, is using it. Close that app, then try again."],
  model: ["The eye tracker didn't load", "Reload the page and try again. If it keeps failing, run “npm install” again to restore the tracker files."],
  unknown: ["The camera didn't start", "Reload the page and try again."],
};

const HOW: { title: string; body: string }[] = [
  { title: "Look at a box", body: "The light moves to it. If looking is hard, the light moves on its own." },
  { title: "Close your eyes", body: "Keep them closed for a second. Normal blinks are ignored." },
  { title: "Gaze Board speaks", body: "It says the words out loud, or plays a voice a family member recorded." },
];

export function Welcome({ stage, error, onStart, onKeyboard }: {
  stage: string | null; error: CameraError | null; onStart: () => void; onKeyboard: () => void;
}) {
  const [title, body] = error ? ERRORS[error.kind] : ["", ""];
  return (
    <div className="fixed inset-0 z-20 overflow-auto bg-canvas">
      <div className="mx-auto grid min-h-full max-w-[1320px] grid-cols-1 content-center gap-x-16 gap-y-10 px-5 pb-10 pt-6 [grid-template-areas:'intro'_'demo'_'how'] sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:px-12 lg:py-12 lg:[grid-template-areas:'intro_demo'_'how_how']">
        <div className="flex min-w-0 max-w-[34rem] flex-col self-center [grid-area:intro]">
          <div className="flex items-center gap-3">
            <Logo className="size-10" />
            <span className="text-xl font-bold tracking-[-0.02em]">Gaze Board</span>
          </div>

          <h1 className="mt-10 text-[clamp(44px,6.2vw,86px)] font-extrabold leading-[0.95] tracking-[-0.045em] lg:mt-14">
            Close your eyes to speak.
          </h1>
          <p className="mt-5 max-w-[32ch] text-[clamp(18px,1.6vw,23px)] leading-snug text-ink-2">
            For people who can't talk after a stroke. Four big boxes, one light, and a camera that sees when the eyes close.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={onStart} disabled={!!stage}
              className="inline-flex h-15 items-center gap-2.5 rounded-full bg-accent px-8 text-lg font-bold text-on-accent transition-opacity disabled:cursor-progress disabled:opacity-70">
              <Icon name="camera" className="size-5" />
              {stage ?? (error ? "Try again" : "Start camera")}
            </button>
            <button onClick={onKeyboard} className="inline-flex h-15 items-center gap-2.5 rounded-full bg-surface px-7 text-lg font-bold ring-1 ring-line">
              Try without a camera
            </button>
          </div>
          <p className="mt-3 text-sm text-ink-2">
            No camera? Tap a box, or hold Space to close the eyes.
          </p>

          {error && (
            <div role="alert" className="mt-6 flex gap-3.5 rounded-[20px] bg-no-soft p-5">
              <Icon name="alert" className="mt-0.5 size-6 text-no" />
              <div>
                <p className="font-bold">{title}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{body}</p>
                {error.kind !== "insecure" && error.message !== error.kind && (
                  <p className="mt-2 font-mono text-xs text-ink-2/80">{error.message}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="aspect-[5/4] w-full min-w-0 self-center [grid-area:demo] lg:aspect-[4/3.4]">
          <MiniScan />
        </div>

        <div className="min-w-0 [grid-area:how]">
          <ol className="grid gap-x-10 gap-y-6 border-t border-line pt-7 sm:grid-cols-3">
            {HOW.map((h, n) => (
              <li key={h.title} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[15px] font-extrabold text-accent">{n + 1}</span>
                <div>
                  <p className="text-[17px] font-bold tracking-[-0.01em]">{h.title}</p>
                  <p className="mt-1 text-[15px] leading-snug text-ink-2">{h.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 flex items-center gap-2 text-sm text-ink-2">
            <Icon name="lock" className="size-4 shrink-0" />
            The video stays on this phone or computer. Nothing is uploaded.
          </p>
        </div>
      </div>
    </div>
  );
}
