import { useEffect, useRef, useState } from "react";
import type { Features, Tracker } from "../lib/tracker";
import type { SayTile, Settings } from "../lib/boards";
import { buildBlinkCalib, useScan, type BlinkCalib } from "../lib/useScan";
import { speak, tones } from "../lib/audio";
import { Badge, Centered, Position, Steps } from "./EyeSetup";
import { ScanBoard } from "./ScanBoard";

type Phase = "position" | "teach" | "practice" | "failed";

const EyeShut = () => (
  <svg viewBox="0 0 64 40" className="w-[clamp(96px,14vw,160px)] fill-none stroke-current" strokeWidth={3.5} strokeLinecap="round" aria-hidden="true">
    <path d="M4 14c7 10 16 14 28 14s21-4 28-14M14 24l-4 7M32 28v8M50 24l4 7" />
  </svg>
);

/** Setup for the simple board: where the eyes point at each box, and what closed eyes look like. */
export function BlinkSetup({ tracker, settings, items, hasCalib, onSaved, onClose }: {
  tracker: Tracker; settings: Settings; items: SayTile[]; hasCalib: boolean; onSaved: (c: BlinkCalib) => void; onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("position");
  const [calib, setCalib] = useState<BlinkCalib | null>(null);
  const say = (t: string) => speak(t, settings.rate, settings.voiceURI);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-canvas">
      <header className="flex h-16 shrink-0 items-center gap-3 px-3 md:h-[76px] md:gap-4 md:px-6">
        <Steps steps={["Check the camera", "Look and close", "Practise"]} idx={phase === "failed" ? 1 : ["position", "teach", "practice"].indexOf(phase)} />
        <button onClick={onClose} className="ml-auto h-11 shrink-0 rounded-full bg-surface px-4 font-bold md:px-5">{hasCalib ? "Cancel" : "Close"}</button>
      </header>
      {phase === "position" && <Position tracker={tracker} say={say} onNext={() => setPhase("teach")} />}
      {phase === "teach" && (
        <Teach tracker={tracker} items={items} say={say}
          onDone={(c) => { setCalib(c); onSaved(c); setPhase("practice"); }} onFail={() => setPhase("failed")} />
      )}
      {phase === "practice" && calib && (
        <Practice tracker={tracker} calib={calib} settings={settings} items={items} say={say}
          onRedo={() => setPhase("teach")} onFinish={onClose} />
      )}
      {phase === "failed" && (
        <Centered>
          <Badge tone="no" icon="x" />
          <h2 className="text-[clamp(30px,4vw,44px)] font-bold tracking-[-0.03em]">The camera lost the face</h2>
          <p className="max-w-[36ch] text-xl text-ink-2">Check the light and the distance, then try again.</p>
          <button autoFocus onClick={() => setPhase("position")} className="h-15 rounded-full bg-accent px-8 text-lg font-bold text-on-accent">Try again</button>
        </Centered>
      )}
    </div>
  );
}

type Step = { kind: "look"; target: number } | { kind: "close" };
// Middle, each box, middle again, close; then once more open and close to firm up the blink reading.
const STEPS: Step[] = [
  { kind: "look", target: -1 }, { kind: "look", target: 0 }, { kind: "look", target: 1 },
  { kind: "look", target: 2 }, { kind: "look", target: 3 }, { kind: "look", target: -1 },
  { kind: "close" }, { kind: "look", target: -1 }, { kind: "close" },
];

function Teach({ tracker, items, say, onDone, onFail }: {
  tracker: Tracker; items: SayTile[]; say: (t: string) => void; onDone: (c: BlinkCalib) => void; onFail: () => void;
}) {
  const [k, setK] = useState(0);
  const [fill, setFill] = useState(0);

  useEffect(() => {
    let dead = false;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    async function gather(ms: number, each: () => void) {
      const t0 = performance.now();
      let n = 0;
      while (performance.now() - t0 < ms && !dead) {
        await frame();
        setFill((performance.now() - t0) / ms);
        if (tracker.faceVisible) { each(); n++; }
      }
      return n;
    }
    (async () => {
      const open: number[] = [], closed: number[] = [];
      const gaze: Features[][] = [[], [], [], [], []];
      for (let i = 0; i < STEPS.length; i++) {
        if (dead) return;
        const st = STEPS[i];
        setK(i); setFill(0);
        if (st.kind === "look") {
          say(st.target < 0 ? "Look at the light in the middle" : `Look at ${items[st.target].label}`);
          tones([660], 0.12);
          await sleep(1300); // let the eyes arrive and settle
          const n = await gather(1700, () => {
            open.push(tracker.blink);
            // Skip mid-blink frames: they say nothing about where the eyes point.
            if (tracker.raw && tracker.blink < 0.45) gaze[st.target + 1].push([...tracker.raw]);
          });
          if (n < 10) return dead || onFail();
        } else {
          say("Now close your eyes until you hear the beep");
          await sleep(2300);
          const n = await gather(1500, () => closed.push(tracker.blink));
          tones([988], 0.35);
          if (n < 10) return dead || onFail();
          await sleep(600);
        }
      }
      if (dead) return;
      say("Open your eyes.");
      onDone(buildBlinkCalib(open, closed, gaze));
    })();
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const st = STEPS[k];
  const C = 289;
  const ring = (
    <svg viewBox="0 0 100 100" className="size-12 -rotate-90 fill-none" strokeWidth={10} aria-hidden="true">
      <circle cx="50" cy="50" r="46" className="stroke-line" />
      <circle cx="50" cy="50" r="46" className="stroke-accent" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - C * fill} />
    </svg>
  );

  if (st.kind === "close") {
    return (
      <Centered>
        <div className="text-ink-2"><EyeShut /></div>
        <h2 className="max-w-[16ch] text-[clamp(30px,4.6vw,60px)] font-extrabold leading-[1.02] tracking-[-0.035em]">Close your eyes until you hear the beep</h2>
        {ring}
      </Centered>
    );
  }
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-center gap-3 px-4 pb-3">
        <p className="text-center text-[clamp(22px,3vw,38px)] font-bold tracking-[-0.02em]">
          {st.target < 0 ? "Look at the light in the middle" : `Look at ${items[st.target].label}`}
        </p>
        <span className="shrink-0 [&>svg]:size-8">{ring}</span>
      </div>
      <ScanBoard items={items} lit={st.target} litProgress={0} closing={0} chosen={null} editing={false} label="Look here" onBox={() => {}} />
      {st.target < 0 && (
        <span className="pointer-events-none absolute left-1/2 top-[calc(50%+24px)] size-24 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
          <span className="absolute inset-0 animate-breathe rounded-full bg-accent/40" />
          <span className="absolute inset-[32%] rounded-full bg-accent ring-4 ring-canvas" />
        </span>
      )}
    </div>
  );
}

function Practice({ tracker, calib, settings, items, say, onRedo, onFinish }: {
  tracker: Tracker; calib: BlinkCalib; settings: Settings; items: SayTile[]; say: (t: string) => void; onRedo: () => void; onFinish: () => void;
}) {
  const [result, setResult] = useState<"none" | "ok" | "wrong">("none");
  const [chosen, setChosen] = useState<number | null>(null);
  const simClosed = useRef(false);
  const steer = settings.gazeAssist && !!calib.gaze;
  const yes = items[0].label;
  const ask = steer ? `Look at ${yes}, then close your eyes` : `When ${yes} lights up, close your eyes`;
  const { view } = useScan({
    tracker, calib, count: items.length, scanMs: settings.scanMs, closeMs: settings.closeMs,
    gazeAssist: settings.gazeAssist, sensitivity: settings.sensitivity,
    paused: result === "ok", simClosed,
    onSelect: (i) => {
      setChosen(i); setTimeout(() => setChosen(null), 600);
      if (i === 0) { tones([660, 880, 1100], 0.12); say("Well done."); setResult("ok"); }
      else { tones([440, 330], 0.15); say(`That chose ${items[i].label}. ${ask}.`); setResult("wrong"); }
    },
  });
  useEffect(() => { say(`${ask} until you hear the sound.`); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 pb-3 text-center">
        {result === "ok" ? (
          <>
            <p className="text-[clamp(22px,3vw,36px)] font-bold tracking-[-0.02em] text-yes">It works.</p>
            <button autoFocus onClick={onFinish} className="h-13 rounded-full bg-accent px-8 text-lg font-bold text-on-accent">Start talking</button>
          </>
        ) : (
          <p className="text-[clamp(20px,2.8vw,34px)] font-bold leading-tight tracking-[-0.02em]">
            {result === "wrong" ? `Not quite. ${ask}.` : ask}
          </p>
        )}
        <button onClick={onRedo} className="font-semibold text-ink-2 underline underline-offset-4">Set up again</button>
        {result !== "ok" && <button onClick={onFinish} className="font-semibold text-ink-2 underline underline-offset-4">Skip</button>}
      </div>
      <ScanBoard items={items} lit={view.lit} litProgress={view.litProgress} closing={view.closing} steered={view.steered}
        chosen={chosen} editing={false} onBox={() => {}} />
      {(calib.weak || calib.gazeWeak) && (
        <p className="px-4 pb-3 text-center font-semibold text-alert">
          {calib.weak ? "Closed eyes are hard to see. More light on the face will help." : "Eye direction wasn't clear, so the light will move by itself."}
        </p>
      )}
    </div>
  );
}
