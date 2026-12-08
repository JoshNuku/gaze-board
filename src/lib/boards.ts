export type Dir = "up" | "left" | "right" | "down";
export const DIRS: Dir[] = ["up", "left", "right", "down"];

export type Tone = "say" | "yes" | "no" | "alert";
export type Tile =
  | { label: string; icon: IconName; go: string }
  | { label: string; icon: IconName; say: string; tone: Tone };
export type Board = { name: string } & Partial<Record<Dir, Tile>>;
export type Boards = Record<string, Board>;

export const isMenu = (t: Tile): t is Extract<Tile, { go: string }> => "go" in t;

export const ICONS = {
  chat: '<path d="M4 5h16v11H10l-6 4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6.5 7S5 17.5 4.5 15l-1-3a1.5 1.5 0 0 1 2.8-1L8 14"/>',
  face: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>',
  drop: '<path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z"/>',
  toilet: '<path d="M7 3h7v6H7zM4 9h15c0 4-3 7-7 7h-.5l.8 5H8.5l.6-5.6C6 14.4 4 12 4 9z"/>',
  turn: '<path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  bolt: '<path d="M13 2L5 13.5h6L10 22l8-11.5h-6z"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14c2.8.2 4.5 2.6 4.5 5.5"/>',
  food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 1.2-3 3.6-3 7v3h3"/>',
  bed: '<path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  light: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0M10 9a2 2 0 0 1 4 0"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5"/>',
  thanks: '<path d="M7 11v9H4v-9zM7 11l4-7c1.4 0 2.3 1.1 2 2.4L12.4 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/>',
  // UI-only glyphs
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  camera: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17v.5"/>',
} as const;
export type IconName = keyof typeof ICONS;
export const TILE_ICONS: IconName[] = [
  "chat", "check", "x", "hand", "face", "drop", "toilet", "turn", "bell", "bolt", "moon",
  "snow", "sun", "heart", "people", "food", "bed", "tv", "light", "ear", "question", "thanks",
];

export const DEFAULT_BOARDS: Boards = {
  home: {
    name: "Home",
    up: { label: "I need", icon: "hand", go: "needs" },
    down: { label: "I feel", icon: "face", go: "feel" },
    left: { label: "No", say: "No.", icon: "x", tone: "no" },
    right: { label: "Yes", say: "Yes.", icon: "check", tone: "yes" },
  },
  needs: {
    name: "I need",
    up: { label: "Water", say: "I would like some water, please.", icon: "drop", tone: "say" },
    left: { label: "Toilet", say: "I need to use the toilet.", icon: "toilet", tone: "say" },
    right: { label: "Move me", say: "Please help me change position.", icon: "turn", tone: "say" },
    down: { label: "Call the nurse", say: "Please call the nurse.", icon: "bell", tone: "alert" },
  },
  feel: {
    name: "I feel",
    up: { label: "In pain", say: "I am in pain.", icon: "bolt", tone: "alert" },
    left: { label: "Tired", say: "I am tired. I want to rest.", icon: "moon", tone: "say" },
    right: { label: "Cold", say: "I feel cold.", icon: "snow", tone: "say" },
    down: { label: "Too hot", say: "I feel too hot.", icon: "sun", tone: "say" },
  },
};

/** The simple board: four big boxes, chosen by closing the eyes while a box is lit. */
export type SayTile = Extract<Tile, { say: string }>;
export const DEFAULT_SIMPLE: SayTile[] = [
  { label: "Yes", say: "Yes.", icon: "check", tone: "yes" },
  { label: "No", say: "No.", icon: "x", tone: "no" },
  { label: "Water", say: "I would like some water, please.", icon: "drop", tone: "say" },
  { label: "I'm in pain", say: "I am in pain.", icon: "bolt", tone: "alert" },
];

export type Settings = {
  /** "scan": boxes light up in turn, close eyes to choose. "look": look at a box. */
  interaction: "scan" | "look";
  scanMs: number;
  closeMs: number;
  readAloud: boolean;
  /** In close-eyes mode, looking at a box moves the light to it. */
  gazeAssist: boolean;
  mode: "dwell" | "blink";
  dwellMs: number;
  sensitivity: number; // 0..1, higher = smaller movement needed
  backMs: number;
  rate: number;
  showCam: boolean;
  theme: "auto" | "light" | "dark";
  voiceURI: string;
};
export const DEFAULT_SETTINGS: Settings = {
  interaction: "scan", scanMs: 2500, closeMs: 900, readAloud: false, gazeAssist: true,
  mode: "dwell", dwellMs: 1800, sensitivity: 0.55, backMs: 1200, rate: 0.9, showCam: true, theme: "auto", voiceURI: "",
};