import { useEffect, useState } from "react";
import type { Settings } from "../lib/boards";
import { englishVoices } from "../lib/voice";
import { speak } from "../lib/audio";
import { Group, Segmented, Sheet, SheetLink } from "./Sheet";

function Slider({ label, help, value, display, min, max, step, onChange }: {
  label: string; help?: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 px-4 py-3.5">
      <div className="flex-1">
        {label}
        {help && <small className="mt-0.5 block text-sm leading-snug text-ink-2">{help}</small>}
      </div>
      <output className="min-w-13 text-right tabular-nums text-ink-2">{display}</output>
      <input type="range" aria-label={label} className="mt-2 h-7 basis-full" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(+e.target.value)} />
    </div>
  );
}

export function SettingsSheet({ open, onClose, settings, set, onResetPhrases }: {
  open: boolean; onClose: () => void; settings: Settings; set: (p: Partial<Settings>) => void; onResetPhrases: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Settings" right={<SheetLink onClick={onClose}>Done</SheetLink>}>
      <Group title="How the person chooses">
        <div className="flex flex-col gap-3 px-4 py-3.5">
          <Segmented label="How the person chooses" value={settings.interaction} onChange={(interaction) => set({ interaction })}
            options={[["scan", "Close eyes (easiest)"], ["look", "Look at a box"]]} />
          <small className="text-sm leading-snug text-ink-2">
            {settings.interaction === "scan"
              ? "Four big boxes light up one at a time. Closing the eyes while a box is lit chooses it."
              : "More boxes and pages. Needs good control of where the eyes look. Run the eye setup after switching."}
          </small>
        </div>
      </Group>

      {settings.interaction === "scan" ? (
      <Group title="Close-eyes mode">
        <label className="flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex-1">Eyes move the light
            <small className="mt-0.5 block text-sm leading-snug text-ink-2">Looking at a box lights it straight away. Closing the eyes still chooses. Needs the eye setup.</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.gazeAssist} onChange={(e) => set({ gazeAssist: e.target.checked })}
            className="relative h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-line transition-colors checked:bg-yes
              after:absolute after:left-0.5 after:top-0.5 after:size-[27px] after:rounded-full after:bg-white after:shadow after:transition-transform checked:after:translate-x-5" />
        </label>
        {settings.gazeAssist && (
          <Slider label="How easily the eyes move the light" help="Lower it if the light jumps to boxes the person isn't looking at."
            value={Math.round(settings.sensitivity * 100)} min={0} max={100} step={5}
            display={`${Math.round(settings.sensitivity * 100)}%`} onChange={(v) => set({ sensitivity: v / 100 })} />
        )}
        <Slider label="How long each box stays lit" help="Make this longer if the person needs more time."
          value={settings.scanMs} min={1000} max={6000} step={250}
          display={`${(settings.scanMs / 1000).toFixed(1)} s`} onChange={(scanMs) => set({ scanMs })} />
        <Slider label="How long to close the eyes" help="Longer stops normal blinks from choosing by mistake."
          value={settings.closeMs} min={500} max={2500} step={100}
          display={`${(settings.closeMs / 1000).toFixed(1)} s`} onChange={(closeMs) => set({ closeMs })} />
        <label className="flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex-1">Say each box as it lights up
            <small className="mt-0.5 block text-sm leading-snug text-ink-2">Helps if the person can't see the screen well.</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.readAloud} onChange={(e) => set({ readAloud: e.target.checked })}
            className="relative h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-line transition-colors checked:bg-yes
              after:absolute after:left-0.5 after:top-0.5 after:size-[27px] after:rounded-full after:bg-white after:shadow after:transition-transform checked:after:translate-x-5" />
        </label>
      </Group>
      ) : (
      <Group title="Look mode">
        <div className="flex items-center gap-3.5 px-4 py-3.5">
          <div className="flex-1">
            Choose by
            <small className="mt-0.5 block text-sm leading-snug text-ink-2">
              {settings.mode === "dwell" ? "Keep looking at a box until its circle fills." : "Look at a box, then close your eyes briefly."}
            </small>
          </div>
          <Segmented label="Choose by" value={settings.mode} onChange={(mode) => set({ mode })}
            options={[["dwell", "Looking"], ["blink", "Blinking"]]} />
        </div>
        <Slider label="How long to look" value={settings.dwellMs} min={600} max={4000} step={100}
          display={`${(settings.dwellMs / 1000).toFixed(1)} s`} onChange={(dwellMs) => set({ dwellMs })} />
        <Slider label="How easy to choose" help="Higher means a smaller eye movement chooses a box. Lower it if boxes get chosen by mistake."
          value={Math.round(settings.sensitivity * 100)} min={0} max={100} step={5}
          display={`${Math.round(settings.sensitivity * 100)}%`} onChange={(v) => set({ sensitivity: v / 100 })} />
        <Slider label="Close eyes to go back" value={settings.backMs} min={600} max={3000} step={100}
          display={`${(settings.backMs / 1000).toFixed(1)} s`} onChange={(backMs) => set({ backMs })} />
      </Group>
      )}

      <Group title="Voice and display">
        <Slider label="Speaking speed" value={settings.rate} min={0.5} max={1.5} step={0.05}
          display={`${settings.rate.toFixed(2)}×`} onChange={(rate) => set({ rate })} />
        <VoicePicker value={settings.voiceURI} onChange={(voiceURI) => set({ voiceURI })} />
        <div className="px-4 py-3.5">
          <button className="font-semibold text-accent" onClick={() => speak("This is how I will sound.", settings.rate, settings.voiceURI)}>
            Play a test phrase
          </button>
        </div>
        <div className="flex items-center gap-3.5 px-4 py-3.5">
          <div className="flex-1">Appearance</div>
          <Segmented label="Appearance" value={settings.theme} onChange={(theme) => set({ theme })}
            options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} />
        </div>
        <label className="flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex-1">Show camera</span>
          <input type="checkbox" role="switch" checked={settings.showCam} onChange={(e) => set({ showCam: e.target.checked })}
            className="relative h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-line transition-colors checked:bg-yes
              after:absolute after:left-0.5 after:top-0.5 after:size-[27px] after:rounded-full after:bg-white after:shadow after:transition-transform checked:after:translate-x-5" />
        </label>
      </Group>

      <Group title="Phrases">
        <div className="px-4 py-3.5">
          <button className="font-semibold text-no" onClick={() => {
            if (confirm("Reset all phrases to the originals? Your changes to tiles will be lost.")) onResetPhrases();
          }}>Reset all phrases</button>
        </div>
      </Group>
    </Sheet>
  );
}


function VoicePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [voices, setVoices] = useState(() => englishVoices());
  useEffect(() => {
    const on = () => setVoices(englishVoices());
    speechSynthesis.addEventListener("voiceschanged", on);
    return () => speechSynthesis.removeEventListener("voiceschanged", on);
  }, []);
  if (!voices.length) return null;
  return (
    <label className="flex items-center gap-3.5 px-4 py-3.5">
      <span className="flex-1">Computer voice
        <small className="mt-0.5 block text-sm leading-snug text-ink-2">Used for boxes without a recording.</small>
      </span>
      <select value={value || voices[0].voiceURI} onChange={(e) => onChange(e.target.value)}
        className="max-w-[55%] rounded-xl bg-surface-2 px-3 py-2 text-[15px] font-semibold">
        {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name.replace(/^Microsoft /, "").replace(/ Online \(Natural\)/, "")} ({v.lang})</option>)}
      </select>
    </label>
  );
}