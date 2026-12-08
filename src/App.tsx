import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_BOARDS, DEFAULT_SETTINGS, DEFAULT_SIMPLE, DIRS, isMenu, type Boards, type Dir, type SayTile, type Settings, type Tile as T } from "./lib/boards";
import { useResolvedTheme, useStored } from "./lib/storage";
import { CameraError, isCalibration, Tracker, type Calibration } from "./lib/tracker";
import { useGaze } from "./lib/useGaze";
import { isBlinkCalib, useScan, type BlinkCalib } from "./lib/useScan";
import { speak, tones } from "./lib/audio";
import { clearClips, clipKey, deleteClip, listClips, playClip } from "./lib/voice";
import { AREA, BOARD_GRID } from "./lib/layout";
import { Icon } from "./components/Icon";
import { Tile } from "./components/Tile";
import { Welcome } from "./components/Welcome";
import { EyeSetup } from "./components/EyeSetup";
import { BlinkSetup } from "./components/BlinkSetup";
import { ScanBoard } from "./components/ScanBoard";
import { SettingsSheet } from "./components/SettingsSheet";
import { EditorSheet } from "./components/EditorSheet";

const ARROWS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

/** Keep the screen on while the board is in use (phones and laptops would otherwise sleep). */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const get = () => navigator.wakeLock.request("screen").then((l) => { lock = l; }).catch(() => {});
    get();
    const vis = () => document.visibilityState === "visible" && get();
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); lock?.release().catch(() => {}); };
  }, [on]);
}

export default function App() {
  const [settings, setSettings] = useStored<Settings>("gb.settings", DEFAULT_SETTINGS, true);
  const [boards, setBoards] = useStored<Boards>("gb3.boards", DEFAULT_BOARDS);
  const [storedCalib, setCalib] = useStored<Calibration | null>("gb2.calib", null);
  const calib = isCalibration(storedCalib) ? storedCalib : null;
  const [items, setItems] = useStored<SayTile[]>("gb.simple", DEFAULT_SIMPLE);
  const [storedBlink, setBlink] = useStored<BlinkCalib | null>("gb.blink", null);
  const blink = isBlinkCalib(storedBlink) ? storedBlink : null;
  useResolvedTheme(settings.theme);
  const set = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }));
  const scan = settings.interaction === "scan";

  const [welcome, setWelcome] = useState(true);
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<CameraError | null>(null);
  const [setup, setSetup] = useState(false);
  const [current, setCurrent] = useState("home");
  const [last, setLast] = useState("");
  // Show what was just said in the header for a few seconds, instead of over the boxes.
  const [justSaid, setJustSaid] = useState(false);
  const [saidN, setSaidN] = useState(0);
  useEffect(() => {
    if (!saidN) return;
    setJustSaid(true);
    const t = setTimeout(() => setJustSaid(false), 5000);
    return () => clearTimeout(t);
  }, [saidN]);
  const [chosen, setChosen] = useState<Dir | null>(null);
  const [editMode, setEditMode] = useState(false);
  /** A direction on the look board, or a box number on the simple board. */
  const [editing, setEditing] = useState<Dir | number | null>(null);
  const [chosenBox, setChosenBox] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [clips, setClips] = useState<Set<string>>(new Set());
  const refreshClips = () => listClips().then(setClips).catch(() => {});
  useEffect(() => { refreshClips(); }, []);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackerRef = useRef<Tracker | null>(null);
  trackerRef.current = tracker;
  const videoCb = useCallback((el: HTMLVideoElement | null) => { videoRef.current = el; if (el) trackerRef.current?.attach(el); }, []);
  const simClosed = useRef(false);
  const simBox = useRef<number | null>(null);
  const simDir = useRef<Dir | null>(null);
  const homeTimer = useRef<number>(undefined);
  const board = boards[current] ?? boards.home;
  const sheetOpen = settingsOpen || editing !== null || menuOpen;
  useWakeLock(!welcome);

  const goBack = useCallback(() => {
    clearTimeout(homeTimer.current);
    setCurrent((c) => { if (c !== "home") tones([880, 520], 0.12); return "home"; });
  }, []);

  const select = (dir: Dir) => {
    const t = board[dir];
    if (!t) return;
    clearTimeout(homeTimer.current);
    setChosen(dir);
    setTimeout(() => setChosen(null), 450);
    if (isMenu(t)) {
      tones([660, 880], 0.1);
      setTimeout(() => setCurrent(t.go), 180);
      return;
    }
    setLast(t.say); setSaidN((n) => n + 1);
    const key = clipKey(current, dir);
    const say = () => clips.has(key) ? playClip(key) : speak(t.say, settings.rate, settings.voiceURI);
    if (t.tone === "alert") { tones([880, 660, 880, 660], 0.22); setTimeout(say, 900); }
    else say();
    if (current !== "home") homeTimer.current = window.setTimeout(() => setCurrent("home"), 3500);
  };
  const selectRef = useRef(select);
  selectRef.current = select;

  const { view, disarm, current: gazeState } = useGaze({
    tracker, calib, settings, board, atHome: current === "home",
    paused: scan || welcome || setup || editMode || sheetOpen,
    simDir, onSelect: (d) => selectRef.current(d), onBack: goBack,
  });

  const selectBox = (i: number) => {
    const t = items[i];
    if (!t) return;
    setChosenBox(i);
    setTimeout(() => setChosenBox(null), 700);
    setLast(t.say); setSaidN((n) => n + 1);
    const key = clipKey("simple", String(i));
    const say = () => clips.has(key) ? playClip(key) : speak(t.say, settings.rate, settings.voiceURI);
    if (t.tone === "alert") { tones([880, 660, 880, 660], 0.22); setTimeout(say, 900); }
    else { tones([880], 0.12); setTimeout(say, 200); }
  };
  const selectBoxRef = useRef(selectBox);
  selectBoxRef.current = selectBox;
  const scanner = useScan({
    tracker, calib: blink, count: items.length, scanMs: settings.scanMs, closeMs: settings.closeMs,
    gazeAssist: settings.gazeAssist, sensitivity: settings.sensitivity, simBox,
    paused: !scan || welcome || setup || editMode || sheetOpen, simClosed,
    onSelect: (i) => selectBoxRef.current(i),
    onLight: (i) => { if (settings.readAloud) speak(items[i]?.label ?? "", settings.rate, settings.voiceURI); },
  });

  async function startCamera() {
    setError(null);
    const t = new Tracker();
    try {
      await t.start(videoRef.current!, setStage);
      setTracker(t);
      setWelcome(false);
      if (scan ? !blink : !calib) setSetup(true);
    } catch (e) {
      console.error(e);
      setError(e instanceof CameraError ? e : new CameraError("unknown", String(e)));
    } finally {
      setStage(null);
    }
  }
  useEffect(() => () => tracker?.stop(), [tracker]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (welcome || setup || sheetOpen) return;
      if (scan) {
        if (e.key === " ") { e.preventDefault(); simClosed.current = true; }
        if (/^[1-4]$/.test(e.key)) simBox.current = +e.key - 1; // keyboard stand-in for looking at a box
        return;
      }
      if (ARROWS[e.key]) { e.preventDefault(); simDir.current = ARROWS[e.key]; }
      else if (e.key === "Backspace" || e.key === "Escape") goBack();
      else if (e.key === " " && settings.mode === "blink" && gazeState.curDir && gazeState.armed) {
        e.preventDefault(); disarm(); select(gazeState.curDir);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") simClosed.current = false;
      if (/^[1-4]$/.test(e.key)) simBox.current = null;
      if (ARROWS[e.key] === simDir.current) simDir.current = null;
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); };
  });

  const saveTile = (t: T) => {
    if (typeof editing === "number") {
      if (!isMenu(t)) setItems((xs) => xs.map((x, i) => i === editing ? t : x));
      setEditing(null);
      return;
    }
    setBoards((b) => ({ ...b, [current]: { ...b[current], [editing!]: t } }));
    setEditing(null);
  };
  const removeTile = () => {
    if (typeof editing === "number") return;
    deleteClip(clipKey(current, editing!)).then(refreshClips);
    setBoards((b) => { const next = { ...b[current] }; delete next[editing!]; return { ...b, [current]: next }; });
    setEditing(null);
  };
  const editTile = typeof editing === "number" ? items[editing] : editing ? board[editing] : undefined;
  const editKey = typeof editing === "number" ? clipKey("simple", String(editing)) : editing ? clipKey(current, editing) : "";
  const noFace = (scan ? scanner.view.status : view.status) === "noface";

  const menuItems: { icon: Parameters<typeof Icon>[0]["name"]; label: string; help: string; run: () => void }[] = [
    { icon: "target", label: "Eye setup", help: scan ? "Do this if closing the eyes doesn't choose, or after moving the screen" : "Do this if boxes are chosen wrongly, or after moving the screen",
      run: () => tracker ? setSetup(true) : (setWelcome(true), setError(null)) },
    { icon: "pencil", label: "Change the boxes", help: "Words, pictures and your own recorded voice", run: () => setEditMode(true) },
    { icon: "sliders", label: "Settings", help: "Speed, voice and appearance", run: () => setSettingsOpen(true) },
  ];

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2.5 px-3 md:h-[76px] md:gap-3.5 md:px-6">
        {editMode ? (
          <>
            <p className="min-w-0 flex-1 truncate text-lg font-bold md:text-2xl">Tap a box to change it</p>
            <button onClick={() => setEditMode(false)} className="h-11 rounded-full bg-accent px-6 font-bold text-on-accent">Done</button>
          </>
        ) : (
          <>
            {!scan && current !== "home" && (
              <button onClick={goBack} className="flex h-11 items-center gap-0.5 rounded-full bg-surface pl-2 pr-4 text-lg font-bold text-accent">
                <Icon name="back" /> Back
              </button>
            )}
            {scan && justSaid ? (
              <p key={saidN} role="status" className="flex min-w-0 animate-pop items-center gap-2 rounded-full bg-ink py-2 pl-3 pr-4 text-lg font-bold text-canvas md:py-2.5 md:pl-4 md:pr-5 md:text-2xl">
                <Icon name="chat" className="size-5 shrink-0" /><span className="truncate">“{last}”</span>
              </p>
            ) : (
              <h1 className="min-w-0 truncate text-xl font-bold tracking-[-0.02em] md:text-3xl">{scan ? "Close your eyes to choose" : board.name}</h1>
            )}
            <button onClick={() => setMenuOpen(true)} aria-label="Carer menu"
              className="ml-auto flex h-11 items-center gap-2 rounded-full bg-surface px-3.5 text-[15px] font-semibold text-ink-2 hover:bg-surface-2 md:px-4">
              <Icon name="sliders" /><span className="max-sm:hidden">Carer</span>
            </button>
          </>
        )}
      </header>

      {scan ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <video ref={videoCb} playsInline muted className="pointer-events-none absolute size-px opacity-0" />
          <ScanBoard items={items} lit={scanner.view.lit} litProgress={scanner.view.litProgress} closing={scanner.view.closing}
            chosen={chosenBox} editing={editMode} steered={scanner.view.steered}
            onBox={(i) => editMode ? setEditing(i) : (scanner.restart(2500), selectBox(i))} />
          {noFace && !editMode && (
            <div role="status" className="pointer-events-none absolute inset-x-0 top-1/2 z-30 mx-auto flex w-fit -translate-y-1/2 items-center gap-3 rounded-full bg-no px-6 py-4 text-lg font-bold text-surface shadow-xl md:text-2xl">
              <Icon name="camera" /> Can't see the face
            </div>
          )}
        </div>
      ) : (
      <main className={`relative ${BOARD_GRID}`}>
        {DIRS.map((d) => (
          <Tile key={current + d} dir={d} tile={board[d]} editing={editMode}
            active={view.active === d} progress={view.progress} chosen={chosen === d}
            onClick={() => editMode ? setEditing(d) : (disarm(), select(d))} />
        ))}

        <section aria-live="polite" className={`flex min-w-0 flex-col items-center justify-center gap-2 p-1 text-center md:gap-3.5 md:p-2 ${AREA.center}`}>
          {/* One permanent video element: remounting it would stop the camera stream. */}
          <div className={`aspect-square w-[clamp(72px,10vw,140px)] rounded-full bg-yes p-1 max-sm:hidden ${tracker && settings.showCam && !noFace ? "" : "pointer-events-none absolute size-px opacity-0"}`}>
            <video ref={videoCb} playsInline muted className="size-full -scale-x-100 rounded-full bg-surface-2 object-cover" />
          </div>
          {noFace && !editMode ? (
            <div className="flex flex-col items-center gap-2 rounded-3xl bg-no-soft px-3 py-4 md:px-5 md:py-6">
              <Icon name="camera" className="size-8 text-no" />
              <p className="text-[clamp(17px,2vw,26px)] font-bold leading-tight">Can't see the face</p>
              <p className="text-[15px] leading-snug text-ink-2 max-sm:hidden">Face the screen. Check the light.</p>
            </div>
          ) : (
            <>
              {last ? (
                <p key={last} className="animate-pop text-[clamp(17px,min(2.4vw,3.4vh),38px)] font-bold leading-[1.15] tracking-[-0.015em]">“{last}”</p>
              ) : (
                <p className="text-[15px] text-ink-2">{tracker ? "Look at a box to speak" : "Hold an arrow key to choose"}</p>
              )}
            </>
          )}
          <p className={`min-h-[1.4em] text-[15px] leading-snug max-sm:text-sm ${view.cueWarn && !noFace ? "font-semibold text-accent" : "text-ink-2"}`}>
            {editMode || noFace ? "" : view.cue}
          </p>
        </section>

        {view.dot && (
          <div aria-hidden="true"
            className="pointer-events-none absolute z-10 -ml-[11px] -mt-[11px] size-[22px] rounded-full border-[3px] border-surface bg-accent opacity-80 shadow-[0_4px_14px_rgba(0,0,0,.25)] transition-[left,top] duration-75 ease-linear"
            style={{ left: `${50 + view.dot.x * 40}%`, top: `${50 + view.dot.y * 38}%` }} />
        )}
      </main>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={() => setMenuOpen(false)}>
          <div role="dialog" aria-label="Carer menu" tabIndex={-1} ref={(el) => el?.focus()} onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] animate-rise outline-none rounded-t-[28px] bg-canvas p-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:rounded-[28px]">
            <div className="mb-2 flex items-center justify-between px-2">
              <h2 className="text-xl font-bold">For the carer</h2>
              <button onClick={() => setMenuOpen(false)} className="px-2 py-1.5 font-bold text-accent">Close</button>
            </div>
            <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface">
              {menuItems.map((m) => (
                <button key={m.label} onClick={() => { setMenuOpen(false); m.run(); }}
                  className="flex w-full items-center gap-4 px-4 py-4 text-left hover:bg-surface-2">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon name={m.icon} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">{m.label}</span>
                    <span className="block text-sm leading-snug text-ink-2">{m.help}</span>
                  </span>
                  <Icon name="chevron" className="size-5 text-ink-2" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {welcome && (
        <Welcome stage={stage} error={error} onStart={startCamera}
          onKeyboard={() => { setWelcome(false); tones([660], 0.1); }} />
      )}
      {setup && tracker && scan && (
        <BlinkSetup tracker={tracker} settings={settings} items={items} hasCalib={!!blink}
          onSaved={setBlink} onClose={() => { setSetup(false); scanner.restart(); }} />
      )}
      {setup && tracker && !scan && (
        <EyeSetup tracker={tracker} settings={settings} current={calib}
          onSaved={setCalib} onClose={() => { setSetup(false); disarm(); }} />
      )}
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} set={set}
        onResetPhrases={() => { setBoards(DEFAULT_BOARDS); setItems(DEFAULT_SIMPLE); setCurrent("home"); clearClips().then(refreshClips); }} />
      <EditorSheet open={editing !== null} tile={editTile} onClose={() => setEditing(null)}
        menuName={editTile && isMenu(editTile) ? boards[editTile.go]?.name : undefined}
        onSave={saveTile} onRemove={removeTile}
        clipKey={editKey} hasClip={!!editKey && clips.has(editKey)} canRemove={typeof editing !== "number"}
        onClipsChanged={refreshClips} />
    </div>
  );
}
