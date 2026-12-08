import type { FaceLandmarker as FL } from "@mediapipe/tasks-vision";
import { DIRS, type Dir } from "./boards";

/** [eyeX, eyeY, headYaw, headPitch]. Signs don't matter: calibration learns them. */
export type Features = number[];
export type Target = "center" | Dir;
export const TARGETS: Target[] = ["center", ...DIRS];

export type Calibration = {
  v: 2;
  means: Record<Target, Features>;
  /** Typical wobble of each reading while holding a gaze, used to weigh features. */
  spread: number[];
  closedThr: number;
};

export class CameraError extends Error {
  constructor(public kind: "insecure" | "denied" | "missing" | "busy" | "model" | "unknown", detail?: string) {
    super(detail ?? kind);
  }
}

export type Placement = {
  /** Face width as a share of the frame width. */
  size: number;
  /** Face centre, -1..1 from the middle of the frame. */
  x: number; y: number;
  /** Mean brightness of the frame, 0..255. */
  light: number;
};

/** Live face readings, refreshed once per video frame. */
export class Tracker {
  feat: Features | null = null;
  raw: Features | null = null;
  blink = 0;
  lastFaceAt = -1e9;
  placement: Placement | null = null;
  video: HTMLVideoElement | null = null;
  private landmarker: FL | null = null;
  private lastTime = -1;
  private raf = 0;
  private canvas = document.createElement("canvas");
  private frames = 0;

  get faceVisible() {
    return performance.now() - this.lastFaceAt < 400;
  }

  async start(video: HTMLVideoElement, onStage?: (s: string) => void) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new CameraError("insecure");
    onStage?.("Waiting for camera permission…");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") throw new CameraError("denied");
      if (name === "NotFoundError" || name === "OverconstrainedError") throw new CameraError("missing");
      if (name === "NotReadableError" || name === "AbortError") throw new CameraError("busy");
      throw new CameraError("unknown", String((e as Error)?.message ?? e));
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
    this.video = video;

    onStage?.("Loading eye tracker…");
    try {
      const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const opts = (delegate: "GPU" | "CPU") => ({
        baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate },
        runningMode: "VIDEO" as const,
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
      // iPhone/iPad Safari can hang forever creating the GPU version, so start with CPU there.
      // Every attempt has a time limit: a stuck attempt moves on to the next instead of waiting forever.
      const order: ("GPU" | "CPU")[] = isAppleMobile() ? ["CPU", "GPU"] : ["GPU", "CPU"];
      let lastErr: unknown = null;
      for (const d of order) {
        onStage?.(d === order[0] ? "Loading eye tracker…" : "Still loading, trying another way…");
        try {
          this.landmarker = await withTimeout(FaceLandmarker.createFromOptions(files, opts(d)), 25000);
          break;
        } catch (e) { lastErr = e; }
      }
      if (!this.landmarker) throw lastErr ?? new Error("timeout");
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      throw new CameraError("model", String((e as Error)?.message ?? e));
    }
    this.loop();
  }

  /** Point the running stream at a newly mounted <video> element (e.g. after switching boards). */
  attach(video: HTMLVideoElement) {
    if (!this.video || video === this.video) return;
    video.srcObject = this.video.srcObject;
    video.play().catch(() => {});
    this.video = video;
  }

  private loop = () => {
    const v = this.video;
    if (this.landmarker && v && v.readyState >= 2 && v.currentTime !== this.lastTime) {
      this.lastTime = v.currentTime;
      const now = performance.now();
      const r = this.landmarker.detectForVideo(v, now);
      const cats = r.faceBlendshapes?.[0]?.categories;
      const lm = r.faceLandmarks?.[0];
      if (cats && lm) {
        const m: Record<string, number> = {};
        for (const c of cats) m[c.categoryName] = c.score;
        const raw = extract(m, r.facialTransformationMatrixes?.[0]?.data);
        this.raw = raw;
        // Light smoothing: enough to steady the dot, little enough to keep it responsive.
        this.feat = this.feat ? raw.map((x, i) => this.feat![i] * 0.55 + x * 0.45) : raw;
        this.blink = (m.eyeBlinkLeft + m.eyeBlinkRight) / 2;
        this.lastFaceAt = now;
        let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
        for (const p of lm) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
        const light = this.frames++ % 15 === 0 ? this.brightness(v) : this.placement?.light ?? 128;
        // Mirror x so "left" matches what the person sees in the preview.
        this.placement = { size: x1 - x0, x: -((x0 + x1) - 1), y: (y0 + y1) - 1, light };
      }
    }
    if (!this.faceVisible) { this.feat = null; this.raw = null; this.placement = null; }
    this.raf = requestAnimationFrame(this.loop);
  };

  private brightness(v: HTMLVideoElement) {
    const c = this.canvas;
    c.width = 32; c.height = 24;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return 128;
    g.drawImage(v, 0, 0, 32, 24);
    const d = g.getImageData(0, 0, 32, 24).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return s / (d.length / 4);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    (this.video?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
  }
}

function extract(m: Record<string, number>, mat?: number[] | Float32Array): Features {
  const ex = (m.eyeLookInLeft + m.eyeLookOutRight - (m.eyeLookOutLeft + m.eyeLookInRight)) / 2;
  const ey = (m.eyeLookUpLeft + m.eyeLookUpRight - (m.eyeLookDownLeft + m.eyeLookDownRight)) / 2;
  let yaw = 0, pitch = 0;
  if (mat) {
    yaw = Math.asin(Math.max(-1, Math.min(1, -mat[2])));
    pitch = Math.atan2(mat[6], mat[10]);
  }
  return [ex, ey, yaw, pitch];
}

const POS: Record<Target, [number, number]> = { center: [0, 0], left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/**
 * Match the reading to the nearest calibrated target, measuring distance in units of
 * each feature's own wobble so steady features count more than noisy ones.
 * A direction wins only if it is clearly nearer than the middle (margin from sensitivity).
 */
export function classify(f: Features, c: Calibration, sensitivity: number) {
  const dist = {} as Record<Target, number>;
  for (const t of TARGETS) {
    let s = 0;
    for (let i = 0; i < f.length; i++) s += ((f[i] - c.means[t][i]) / c.spread[i]) ** 2;
    dist[t] = Math.sqrt(s);
  }
  let best: Dir = "up";
  for (const d of DIRS) if (dist[d] < dist[best]) best = d;
  const margin = 0.6 + 0.45 * sensitivity; // 0.6 strict … 1.05 easy
  const lost = Math.min(...TARGETS.map((t) => dist[t])) > 14;
  const dir = !lost && dist[best] < dist.center * margin ? best : null;

  // Soft position for the on-screen dot.
  let wx = 0, wy = 0, wsum = 0;
  const m = Math.min(...TARGETS.map((t) => dist[t]));
  for (const t of TARGETS) {
    const w = Math.exp(-((dist[t] - m) ** 2) / 4);
    wx += w * POS[t][0]; wy += w * POS[t][1]; wsum += w;
  }
  return { dir, lost, dot: { x: wx / wsum, y: wy / wsum } };
}

export type Sample = { f: Features; blink: number };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Build a calibration from samples gathered at each target, and with eyes closed. */
export function buildCalibration(s: Record<Target | "closed", Sample[]>) {
  const floors = [0.02, 0.02, 0.008, 0.008];
  const means = {} as Record<Target, Features>;
  const vars: number[][] = [];
  for (const t of TARGETS) {
    const rows = s[t].map((o) => o.f);
    means[t] = rows[0].map((_, i) => median(rows.map((r) => r[i])));
    vars.push(means[t].map((mu, i) => median(rows.map((r) => (r[i] - mu) ** 2))));
  }
  // Pooled wobble per feature (robust), never below a floor.
  const spread = means.center.map((_, i) => Math.max(Math.sqrt(vars.reduce((a, v) => a + v[i], 0) / vars.length) * 1.5, floors[i]));

  const open = TARGETS.flatMap((t) => s[t].map((o) => o.blink)).sort((a, b) => a - b);
  const openHi = open[Math.floor(open.length * 0.97)];
  const closedAvg = median(s.closed.map((o) => o.blink));
  const closedThr = Math.min(0.92, Math.max(0.35, openHi + (closedAvg - openHi) * 0.6));

  // How far apart each direction is from the middle, in wobble units.
  const sep = Object.fromEntries(DIRS.map((d) => [d,
    Math.sqrt(means[d].reduce((a, x, i) => a + ((x - means.center[i]) / spread[i]) ** 2, 0))])) as Record<Dir, number>;
  const weak = DIRS.filter((d) => sep[d] < 3);
  const calib: Calibration = { v: 2, means, spread, closedThr };
  return { calib, weak, blinkWeak: closedAvg - openHi < 0.15 };
}

export const isCalibration = (c: unknown): c is Calibration => (c as Calibration)?.v === 2;

/** iPhone, iPad (including iPads that report as a Mac), iPod. */
function isAppleMobile() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function withTimeout<T>(p: Promise<T>, ms: number) {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out after ${ms / 1000} s`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
