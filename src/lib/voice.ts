// Recorded phrases, kept in IndexedDB so carers can use any language (Twi, Ga, Ewe…).

const DB = "gaze-board";
const STORE = "clips";

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

export const clipKey = (board: string, dir: string) => `${board}.${dir}`;
export const saveClip = (key: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, key));
export const deleteClip = (key: string) => tx("readwrite", (s) => s.delete(key));
export const getClip = (key: string) => tx<Blob | undefined>("readonly", (s) => s.get(key));
export const listClips = () => tx<IDBValidKey[]>("readonly", (s) => s.getAllKeys()).then((k) => new Set(k.map(String)));
export const clearClips = () => tx("readwrite", (s) => s.clear());

let current: HTMLAudioElement | null = null;
export async function playClip(key: string) {
  const blob = await getClip(key);
  if (!blob) return false;
  current?.pause();
  speechSynthesis?.cancel();
  current = new Audio(URL.createObjectURL(blob));
  await current.play().catch(() => {});
  return true;
}

/** Record from the microphone. Call stop() on the returned handle to get the clip. */
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () => new Promise<Blob>((res) => {
      rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); res(new Blob(chunks, { type: rec.mimeType })); };
      rec.stop();
    }),
  };
}

const FEMALE = /female|samantha|karen|moira|tessa|serena|kate|stephanie|martha|fiona|victoria|allison|\bava\b|susan|zoe|nicky|catherine|veena|zira|hazel|aria|jenny|sonia|libby|maisie|ezinne|asilia|imani|leah|natasha|clara|emily|michelle|emma|molly|\bana\b|abena/i;
const NATURAL = /natural|neural|enhanced|premium|online|google/i;

/**
 * English voices, best first: natural-sounding before robotic, women's voices before men's,
 * then West African and British accents.
 */
export function englishVoices() {
  const accent = (v: SpeechSynthesisVoice) =>
    /en-GH/i.test(v.lang) ? 0 : /en-NG/i.test(v.lang) ? 1 : /en-GB/i.test(v.lang) ? 2 : /en-(KE|ZA|TZ)/i.test(v.lang) ? 3 : 4;
  const score = (v: SpeechSynthesisVoice) =>
    (NATURAL.test(v.name) ? 0 : 100) + (FEMALE.test(v.name) ? 0 : 10) + accent(v);
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en")).sort((a, b) => score(a) - score(b));
}
