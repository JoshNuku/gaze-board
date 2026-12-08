import type { SayTile } from "../lib/boards";
import { Icon } from "./Icon";

const TONE = {
  say: ["var(--accent)", "bg-surface"],
  yes: ["var(--yes)", "bg-yes-soft"],
  no: ["var(--no)", "bg-no-soft"],
  alert: ["var(--alert)", "bg-alert-soft"],
} as const;

/** Four big boxes in a 2×2 grid. The lit box is the one a long eye-close will choose. */
export function ScanBoard({ items, lit, litProgress, closing, chosen, editing, onBox, steered = false, label }: {
  items: SayTile[]; lit: number; litProgress: number; closing: number; chosen: number | null; editing: boolean; steered?: boolean;
  /** Optional words shown on the lit box (used by setup: "Look here"). */
  label?: string;
  onBox: (i: number) => void;
}) {
  return (
    <main className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2.5 px-3 pb-3 md:gap-4 md:px-6 md:pb-6">
      {items.map((t, i) => {
        const [tone, bg] = TONE[t.tone ?? "say"];
        const on = lit === i;
        const picked = chosen === i;
        const C = 289;
        return (
          <button key={i} onClick={() => onBox(i)}
            aria-label={`${t.label}: says “${t.say}”`}
            style={{
              boxShadow: on ? `0 0 0 6px ${tone}, 0 24px 50px -20px ${tone}` : undefined,
              backgroundColor: picked ? tone : undefined,
            }}
            className={`relative isolate flex min-w-0 flex-col items-center justify-center gap-[clamp(8px,2vh,24px)] overflow-hidden rounded-[26px] p-3 text-center
              transition-[transform,box-shadow,opacity] duration-300 ease-spring md:rounded-[34px]
              ${picked ? "text-surface" : bg} ${on ? "z-10 scale-[1.02]" : lit >= 0 && !editing ? "opacity-55" : ""}
              ${editing ? "outline-2 outline-dashed outline-line" : ""}`}>
            <span className="relative aspect-square w-[clamp(64px,min(14vw,16vh),168px)]" style={{ color: picked ? "var(--surface)" : tone }}>
              <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90 fill-none stroke-current" strokeWidth={6}>
                <circle cx="50" cy="50" r="46" className="opacity-15" />
                {/* fills while the eyes are closed on this box */}
                <circle cx="50" cy="50" r="46" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - C * (on ? closing : picked ? 1 : 0)} />
              </svg>
              <Icon name={t.icon} className="absolute inset-0 m-auto size-[50%]" strokeWidth={2} />
            </span>
            <span className="text-[clamp(26px,min(6vw,7.5vh),88px)] font-bold leading-[1.02] tracking-[-0.03em] [hyphens:auto]">{t.label}</span>

            {/* time left on this box */}
            {on && label && (
              <span className="absolute inset-x-3 top-3 rounded-full py-1.5 text-[clamp(15px,2vw,22px)] font-bold text-surface" style={{ background: tone }}>{label}</span>
            )}
            {on && steered && !editing && (
              <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1 text-sm font-bold" style={{ color: tone }}>
                <Icon name="eye" className="size-4" /> Close eyes to choose
              </span>
            )}
            {on && !editing && !steered && !label && (
              <span className="absolute inset-x-0 bottom-0 h-2 origin-left" style={{ background: tone, transform: `scaleX(${1 - litProgress})` }} />
            )}
            {editing && (
              <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-accent text-on-accent">
                <Icon name="pencil" className="size-5" />
              </span>
            )}
          </button>
        );
      })}
    </main>
  );
}
