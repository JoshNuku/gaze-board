import { useEffect, useRef, useState } from "react";
import { deleteClip, playClip, saveClip, startRecording } from "../lib/voice";
import { Icon } from "./Icon";
import { Group } from "./Sheet";

/** Lets a carer record the phrase in their own voice, in any language. Saved as soon as recording stops. */
export function VoiceRecorder({ clipKey, has, onChange }: { clipKey: string; has: boolean; onChange: () => void }) {
  const [state, setState] = useState<"idle" | "recording" | "saving">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const rec = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);

  useEffect(() => {
    if (state !== "recording") return;
    const t0 = Date.now();
    const id = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      setSecs(s);
      if (s >= 10) stop(); // keep clips short
    }, 100);
    return () => clearInterval(id);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    setErr("");
    try {
      rec.current = await startRecording();
      setSecs(0);
      setState("recording");
    } catch {
      setErr("The microphone is blocked. Allow it in the browser's address bar, then try again.");
    }
  }
  async function stop() {
    if (!rec.current) return;
    setState("saving");
    const blob = await rec.current.stop();
    rec.current = null;
    if (blob.size > 0) await saveClip(clipKey, blob);
    setState("idle");
    onChange();
  }

  return (
    <Group title="Your own voice">
      <div className="flex flex-col gap-3 px-4 py-4">
        <p className="text-[15px] leading-snug text-ink-2">
          Record this phrase in any language: Twi, Ga, Ewe, Hausa or English. It plays instead of the computer voice.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          {state === "recording" ? (
            <button onClick={stop} className="flex h-12 items-center gap-2.5 rounded-full bg-no px-5 font-bold text-surface">
              <span className="size-3 rounded-sm bg-surface" /> Stop ({Math.floor(secs)} s)
            </button>
          ) : (
            <button onClick={start} disabled={state === "saving"}
              className="flex h-12 items-center gap-2.5 rounded-full bg-accent px-5 font-bold text-on-accent disabled:opacity-50">
              <span className="size-3 rounded-full bg-no ring-2 ring-on-accent" /> {has ? "Record again" : "Record"}
            </button>
          )}
          {has && state === "idle" && (
            <>
              <button onClick={() => playClip(clipKey)} className="flex h-12 items-center gap-2 rounded-full bg-surface-2 px-5 font-bold">
                <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg> Play
              </button>
              <button onClick={async () => { await deleteClip(clipKey); onChange(); }} className="h-12 px-3 font-semibold text-no">
                Delete recording
              </button>
            </>
          )}
        </div>
        {state === "recording" && <p className="text-[15px] font-semibold text-no">Recording. Speak the phrase now.</p>}
        {err && <p className="text-[15px] font-semibold text-no">{err}</p>}
      </div>
    </Group>
  );
}
