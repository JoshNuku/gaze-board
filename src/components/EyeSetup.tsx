import { useEffect, useRef, useState } from "react";
import { buildCalibration, classify, type Calibration, type Sample, type Target, type Tracker } from "../lib/tracker";
import { DIRS, type Dir, type Settings } from "../lib/boards";
import { AREA, BOARD_GRID, DIR_WORD } from "../lib/layout";
import { speak, tones } from "../lib/audio";
import { Icon } from "./Icon";

type Phase = "position" | "follow" | "practice" | "failed";

/** Guided, three-step eye setup a carer can run without any technical knowledge. */
export function EyeSetup({ tracker, settings, current, onSaved, onClose }: {
  tracker: Tracker; settings: Settings; current: Calibration | null; onSaved: (c: Calibration) => void; onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("position");
  const [calib, setCalib] = useState<Calibration | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const say = (t: string) => speak(t, settings.rate, settings.voiceURI);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-canvas">
      <header className="flex h-16 shrink-0 items-center gap-3 px-3 md:h-[76px] md:gap-4 md:px-6">
        <Steps steps={["Check the camera", "Follow the light", "Practise"]} idx={phase === "failed" ? 1 : ["position", "follow", "practice"].indexOf(phase)} />
        <button onClick={onClose} className="ml-auto h-11 shrink-0 rounded-full bg-surface px-4 font-bold md:px-5">
          {current ? "Cancel" : "Close"}
        </button>
      </header>

      {phase === "position" && <Position tracker={tracker} say={say} onNext={() => setPhase("follow")} />}
      {phase === "follow" && (
        <Follow tracker={tracker} say={say}
          onDone={(c, n) => { setCalib(c); setNotes(n); onSaved(c); setPhase("practice"); }}
          onFail={(n) => { setNotes(n); setPhase("failed"); }} />
      )}
      {phase === "practice" && calib && (
        <Practice tracker={tracker} calib={calib} settings={settings} notes={notes} say={say}
          onRedo={() => setPhase("position")} onFinish={onClose} />
      )}
      {phase === "failed" && (
        <Centered>
          <Badge tone="no" icon="x" />
          <h2 className="text-[clamp(32px,4vw,44px)] font-bold tracking-[-0.03em]">The camera lost the face</h2>
          <p className="max-w-[40ch] text-xl text-ink-2">{notes[0] ?? "Check the light and the distance, then try again."}</p>
          <button autoFocus onClick={() => setPhase("position")} className="h-15 rounded-full bg-accent px-8 text-lg font-bold text-on-accent">Try again</button>
        </Centered>
      )}
    </div>
  );
}

export function Steps({ steps, idx }: { steps: string[]; idx: number }) {
  return (
    <ol className="flex min-w-0 items-center gap-1.5 md:gap-3" aria-label="Setup steps">
      {steps.map((label, i) => (
        <li key={label} className={`flex min-w-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-semibold md:pr-3.5 md:text-[15px] ${i === idx ? "bg-surface text-ink" : "text-ink-2"}`}
          aria-current={i === idx ? "step" : undefined}>
          <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm ${i < idx ? "bg-yes text-surface" : i === idx ? "bg-accent text-on-accent" : "bg-line text-ink-2"}`}>
            {i < idx ? <Icon name="check" className="size-4" strokeWidth={3} /> : i + 1}
          </span>
          <span className={`truncate whitespace-nowrap ${i === idx ? "" : "max-md:hidden"}`}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export const Centered = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">{children}</div>
);
export const Badge = ({ tone, icon }: { tone: "yes" | "no" | "alert"; icon: "check" | "x" }) => (
  <div className={`grid size-18 place-items-center rounded-[22px] text-surface ${{ yes: "bg-yes", no: "bg-no", alert: "bg-alert" }[tone]}`}>
    <Icon name={icon} className="size-10" strokeWidth={2.5} />
  </div>
);

/* ---------- Step 1: position ---------- */

export function useTick(ms = 150) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}

export function Position({ tracker, say, onNext }: { tracker: Tracker; say: (t: string) => void; onNext: () => void }) {
  useTick();
  const video = useRef<HTMLVideoElement>(null);
  const goodSince = useRef(0);
  useEffect(() => {
    if (video.current && tracker.video) { video.current.srcObject = tracker.video.srcObject; video.current.play().catch(() => {}); }
    say("Sit facing the screen. Wait until every line turns green.");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const p = tracker.placement;
  const checks: { ok: boolean; good: string; fix: string }[] = [
    { ok: !!p, good: "Face found", fix: "Face the screen so the camera can see the whole face" },
    { ok: !!p && p.size >= 0.2 && p.size <= 0.6, good: "Good distance",
      fix: !p ? "Distance" : p.size < 0.2 ? "Move closer to the screen" : "Move a little further back" },
    { ok: !!p && Math.abs(p.x) < 0.35 && Math.abs(p.y) < 0.45, good: "In the middle",
      fix: !p ? "Position" : Math.abs(p.x) >= 0.35 ? `Move ${p.x > 0 ? "left" : "right"} a little` : `Move the screen ${p.y > 0 ? "down" : "up"} a little` },
    { ok: !!p && p.light >= 55, good: "Enough light", fix: "Turn on a light, or face a window" },
  ];
  const allOk = checks.every((c) => c.ok);
  if (allOk && !goodSince.current) goodSince.current = performance.now();
  if (!allOk) goodSince.current = 0;
  const ready = allOk && performance.now() - goodSince.current > 800;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
    <div className="grid min-h-full items-center gap-5 px-4 pb-8 pt-1 md:gap-8 md:px-6 lg:grid-cols-2 lg:gap-14 lg:px-16">
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] shrink-0 overflow-hidden rounded-[24px] bg-surface-2 max-lg:max-w-[min(560px,48dvh*4/3)] md:rounded-[32px]">
        <video ref={video} playsInline muted className="size-full -scale-x-100 object-cover" />
        {/* face guide */}
        <div className={`absolute left-1/2 top-1/2 h-[68%] w-[42%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-4 border-dashed transition-colors ${allOk ? "border-yes" : "border-white/80"}`} />
      </div>
      <div className="mx-auto flex w-full max-w-[30rem] flex-col gap-5 md:gap-6">
        <div>
          <h2 className="text-[clamp(28px,4vw,52px)] font-extrabold leading-none tracking-[-0.035em]">Check the camera</h2>
          <p className="mt-2 text-lg text-ink-2 md:mt-3 md:text-xl">Put the face inside the oval. Wait until every line turns green.</p>
        </div>
        <ul className="flex flex-col gap-2.5">
          {checks.map((c, i) => (
            <li key={i} className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 text-lg font-semibold md:py-3.5 transition-colors ${c.ok ? "bg-yes-soft" : "bg-surface"}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full ${c.ok ? "bg-yes text-surface" : "bg-line text-ink-2"}`}>
                <Icon name={c.ok ? "check" : "x"} className="size-4" strokeWidth={3} />
              </span>
              {c.ok ? c.good : c.fix}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={onNext} disabled={!ready}
            className="h-15 rounded-full bg-accent px-9 text-lg font-bold text-on-accent transition-opacity disabled:opacity-40">
            Next
          </button>
          {!ready && <button onClick={onNext} className="font-semibold text-ink-2 underline underline-offset-4">Continue anyway</button>}
        </div>
      </div>
    </div>
    </div>
  );
}

/* ---------- Step 2: follow the light ---------- */

const ORDER: Target[] = ["center", "left", "right", "up", "down", "center"];
const PROMPT: Record<Target, string> = {
  center: "Look at the light in the middle", left: "Look at the left box", right: "Look at the right box",
  up: "Look at the top box", down: "Look at the bottom box",
};

function Follow({ tracker, say, onDone, onFail }: {
  tracker: Tracker; say: (t: string) => void; onDone: (c: Calibration, notes: string[]) => void; onFail: (notes: string[]) => void;
}) {
  const [i, setI] = useState(0);
  const [fill, setFill] = useState(0);
  const [closed, setClosed] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    let dead = false;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const frame = () => new Promise((r) => requestAnimationFrame(r));

    async function gather(ms: number, keep: (s: Sample) => boolean) {
      for (let attempt = 0; attempt < 3 && !dead; attempt++) {
        const out: Sample[] = [];
        const t0 = performance.now();
        while (performance.now() - t0 < ms && !dead) {
          await frame();
          setFill((performance.now() - t0) / ms);
          const raw = tracker.raw;
          if (raw && tracker.faceVisible) {
            const s = { f: [...raw], blink: tracker.blink };
            if (keep(s)) out.push(s);
          }
        }
        if (out.length >= 12) { setHint(""); return out; }
        setHint("I can't see the face clearly. Keep the head still and the face in view.");
        await sleep(1000);
      }
      return null;
    }

    (async () => {
      const samples: Record<string, Sample[]> = {};
      for (let k = 0; k < ORDER.length; k++) {
        if (dead) return;
        const t = ORDER[k];
        setI(k); setFill(0); setClosed(false);
        say(PROMPT[t]);
        tones([660], 0.12);
        await sleep(1400); // let the eyes arrive and settle
        // Skip frames mid-blink: they say nothing about where the eyes point.
        const s = await gather(1800, (x) => x.blink < 0.45);
        if (dead) return;
        if (!s) return onFail(["The camera lost the face. Check the light and the distance, then try again."]);
        samples[t] = [...(samples[t] ?? []), ...s];
      }
      setClosed(true); setFill(0);
      say("Now close your eyes until you hear the beep");
      await sleep(2600);
      const c = await gather(1500, () => true);
      if (dead) return;
      tones([988], 0.35);
      if (!c) return onFail(["The camera lost the face while the eyes were closed. Try again."]);
      samples.closed = c;
      const { calib, weak, blinkWeak } = buildCalibration(samples as Record<Target | "closed", Sample[]>);
      const notes: string[] = [];
      if (weak.length) notes.push(`Looking at the ${weak.map((d) => DIR_WORD[d]).join(" and ")} box was hard to tell apart from the middle. It may help to bring the screen closer.`);
      if (blinkWeak) notes.push("Closing the eyes was hard to see, so use the Home button to go back.");
      onDone(calib, notes);
    })();
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const target = ORDER[i];
  const ring = 289;
  return (
    <>
      <main className={BOARD_GRID}>
        {DIRS.map((d) => {
          const on = !closed && target === d;
          return (
            <div key={d} className={`flex flex-col items-center justify-center gap-3 rounded-[30px] transition-colors duration-300 ${AREA[d]} ${on ? "bg-accent text-on-accent" : "bg-surface/60"}`}>
              {on && <>
                <span className="relative size-[clamp(64px,7vw,96px)]">
                  <span className="absolute inset-0 animate-breathe rounded-full bg-on-accent/40" />
                  <span className="absolute inset-[30%] rounded-full bg-on-accent" />
                </span>
                <span className="px-2 text-center text-[clamp(18px,min(3.2vw,4.6vh),44px)] font-bold leading-tight tracking-[-0.02em]">Look here</span>
              </>}
            </div>
          );
        })}
        <div className={`flex flex-col items-center justify-center gap-4 text-center ${AREA.center}`}>
          {closed ? (
            <>
              <svg viewBox="0 0 64 32" className="w-24 fill-none stroke-ink" strokeWidth={4} strokeLinecap="round" aria-hidden="true">
                <path d="M6 10c7 10 16 14 26 14s19-4 26-14M14 19l-4 6M32 24v7M50 19l4 6" />
              </svg>
              <p className="text-[clamp(24px,2.6vw,36px)] font-bold tracking-[-0.02em]">Close your eyes until you hear the beep</p>
            </>
          ) : target === "center" ? (
            <>
              <span className="relative size-24">
                <span className="absolute inset-0 animate-breathe rounded-full bg-accent/30" />
                <span className="absolute inset-[34%] rounded-full bg-accent" />
              </span>
              <p className="text-[clamp(24px,2.6vw,36px)] font-bold tracking-[-0.02em]">Look at the light</p>
            </>
          ) : (
            <p className="text-xl font-semibold text-ink-2">{PROMPT[target]}</p>
          )}
          <svg viewBox="0 0 100 100" className="size-12 -rotate-90 fill-none stroke-accent" strokeWidth={10} aria-hidden="true">
            <circle cx="50" cy="50" r="46" className="stroke-line" />
            <circle cx="50" cy="50" r="46" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring - ring * fill} />
          </svg>
          {hint && <p className="max-w-[26ch] font-semibold text-no">{hint}</p>}
        </div>
      </main>
    </>
  );
}

/* ---------- Step 3: practice ---------- */

function Practice({ tracker, calib, settings, notes, say, onRedo, onFinish }: {
  tracker: Tracker; calib: Calibration; settings: Settings; notes: string[]; say: (t: string) => void; onRedo: () => void; onFinish: () => void;
}) {
  useTick(50);
  const [done, setDone] = useState<Set<Dir>>(new Set());
  const hold = useRef<{ dir: Dir | null; since: number }>({ dir: null, since: 0 });
  const HOLD = 900;
  useEffect(() => { say("Now practise. Look at each box until it turns green."); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const r = tracker.feat ? classify(tracker.feat, calib, settings.sensitivity) : null;
  const dir = r && !r.lost ? r.dir : null;
  const now = performance.now();
  if (dir !== hold.current.dir) hold.current = { dir, since: now };
  const p = dir ? Math.min(1, (now - hold.current.since) / HOLD) : 0;
  useEffect(() => {
    if (dir && p >= 1 && !done.has(dir)) {
      const next = new Set(done).add(dir);
      setDone(next);
      tones(next.size === 4 ? [660, 880, 1100] : [880], 0.12);
      if (next.size === 4) say("Well done. Everything works.");
    }
  });
  const all = done.size === 4;
  const ring = 289;

  return (
    <main className={`relative ${BOARD_GRID}`}>
      {DIRS.map((d) => {
        const ok = done.has(d);
        const on = dir === d;
        return (
          <div key={d}
            className={`flex flex-col items-center justify-center gap-2 rounded-[30px] transition-[background-color,box-shadow] duration-300 ${AREA[d]} ${ok ? "bg-yes-soft" : "bg-surface"}`}
            style={{ boxShadow: on ? `0 0 0 4px ${ok ? "var(--yes)" : "var(--accent)"}` : undefined }}>
            <span className={`relative size-[clamp(64px,7vw,100px)] ${ok ? "text-yes" : "text-accent"}`}>
              <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90 fill-none stroke-current" strokeWidth={6}>
                <circle cx="50" cy="50" r="46" className="opacity-15" />
                <circle cx="50" cy="50" r="46" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ok ? 0 : ring - ring * (on ? p : 0)} />
              </svg>
              {ok && <Icon name="check" className="absolute inset-0 m-auto size-[46%]" strokeWidth={2.5} />}
            </span>
            <span className="text-[clamp(20px,2.2vw,30px)] font-bold tracking-[-0.02em]">{ok ? "Works" : `Look ${DIR_WORD[d] === "top" ? "up" : DIR_WORD[d] === "bottom" ? "down" : DIR_WORD[d]}`}</span>
          </div>
        );
      })}
      <div className={`flex flex-col items-center justify-center gap-4 text-center ${AREA.center}`}>
        {all ? (
          <>
            <Badge tone="yes" icon="check" />
            <p className="text-[clamp(26px,2.8vw,40px)] font-bold leading-tight tracking-[-0.02em]">Everything works</p>
            <button autoFocus onClick={onFinish} className="h-15 rounded-full bg-accent px-9 text-lg font-bold text-on-accent">Start talking</button>
          </>
        ) : (
          <>
            <p className="text-[clamp(22px,2.4vw,34px)] font-bold leading-tight tracking-[-0.02em]">Look at each box until it turns green</p>
            <p className="text-lg text-ink-2">{done.size} of 4 done</p>
            {notes.map((n) => <p key={n} className="max-w-[32ch] text-[15px] font-medium text-alert">{n}</p>)}
          </>
        )}
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <button onClick={onRedo} className="font-semibold text-ink-2 underline underline-offset-4">Set up again</button>
          {!all && <button onClick={onFinish} className="font-semibold text-ink-2 underline underline-offset-4">Skip practice</button>}
        </div>
      </div>
      {r && !r.lost && (
        <div aria-hidden="true" className="pointer-events-none absolute z-10 -ml-[13px] -mt-[13px] size-[26px] rounded-full border-[3px] border-surface bg-accent opacity-90 shadow-[0_4px_14px_rgba(0,0,0,.25)] transition-[left,top] duration-75"
          style={{ left: `${50 + r.dot.x * 40}%`, top: `${50 + r.dot.y * 38}%` }} />
      )}
    </main>
  );
}

