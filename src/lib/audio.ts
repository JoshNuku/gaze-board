import { englishVoices } from "./voice";

let ctx: AudioContext | undefined;

export function tones(freqs: number[], gap = 0.22) {
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      const t = t0 + i * gap;
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx!.destination);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + gap - 0.02);
      o.start(t);
      o.stop(t + gap);
    });
  } catch {
    /* audio unavailable */
  }
}

/** Speak with the chosen voice, or the best English voice available. */
export function speak(text: string, rate = 0.9, voiceURI = "") {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  u.rate = rate;
  const voices = englishVoices();
  const v = voices.find((x) => x.voiceURI === voiceURI) ?? voices[0];
  if (v) { u.voice = v; u.lang = v.lang; }
  speechSynthesis.speak(u);
}

/**
 * Voices read "No." as "number" (the abbreviation). Drop the full stop after a lone "no"
 * so it is said as the word.
 */
export function forSpeech(text: string) {
  return text
    .replace(/\b(no)\.\s*$/i, "$1")        // "No." at the end -> "No"
    .replace(/\b(no)\.(?=\s)/gi, "$1,");   // "No. Thank you" -> "No, thank you"
}
