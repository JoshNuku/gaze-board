import { isMenu, type Dir, type Tile as T } from "../lib/boards";
import { Icon } from "./Icon";

const TONE = {
  menu: { tone: "var(--accent)", bg: "bg-surface" },
  say: { tone: "var(--accent)", bg: "bg-surface" },
  yes: { tone: "var(--yes)", bg: "bg-yes-soft" },
  no: { tone: "var(--no)", bg: "bg-no-soft" },
  alert: { tone: "var(--alert)", bg: "bg-alert-soft" },
} as const;

const AREA: Record<Dir, string> = {
  up: "[grid-area:up] flex-row",
  down: "[grid-area:down] flex-row",
  left: "[grid-area:left] flex-col text-center",
  right: "[grid-area:right] flex-col text-center",
};

const C = 289; // ring circumference (r = 46)

export function Tile({ dir, tile, active, progress, chosen, editing, onClick }: {
  dir: Dir; tile?: T; active: boolean; progress: number; chosen: boolean; editing: boolean; onClick: () => void;
}) {
  const key = !tile ? "say" : isMenu(tile) ? "menu" : tile.tone ?? "say";
  const t = TONE[key];
  const wide = dir === "up" || dir === "down";
  const p = active ? progress : 0;

  return (
    <button
      onClick={onClick}
      aria-label={!tile ? `Empty ${dir} tile` : isMenu(tile) ? `${tile.label}, more choices` : `${tile.label}: says “${tile.say}”`}
      style={{
        ["--tone" as string]: t.tone,
        boxShadow: active ? `0 0 0 4px ${t.tone}, 0 18px 40px -18px ${t.tone}` : undefined,
      }}
      className={[
        "relative isolate flex min-w-0 items-center justify-center gap-2 rounded-[22px] px-2 py-2 text-left sm:gap-4 md:gap-9 md:rounded-[30px] md:px-7 md:py-5",
        "transition-[transform,box-shadow,background-color,color] duration-300 ease-spring",
        AREA[dir],
        !tile ? "outline-2 -outline-offset-2 outline-dashed outline-line" : chosen ? "bg-(--tone) text-surface" : t.bg,
        active ? (wide ? "scale-y-[1.02]" : "scale-[1.012]") : "",
      ].join(" ")}
    >
      {/* gaze wash */}
      <span className="absolute inset-0 -z-10 rounded-[inherit] bg-(--tone)" style={{ opacity: chosen ? 0 : p * 0.12 }} />

      {tile && (
        <>
          <span className={`relative aspect-square w-[clamp(46px,min(9vw,11vh),128px)] shrink-0 ${chosen ? "text-surface" : "text-(--tone)"}`}>
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90 fill-none stroke-current" strokeWidth={5}>
              <circle cx="50" cy="50" r="46" className="opacity-15" />
              <circle cx="50" cy="50" r="46" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - C * p} />
            </svg>
            <Icon name={tile.icon} className="absolute inset-0 m-auto size-[46%]" strokeWidth={1.9} />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-[clamp(21px,min(4.6vw,6.6vh),72px)] font-bold leading-[1.02] tracking-[-0.025em] [hyphens:auto]">{tile.label}</span>
            {isMenu(tile) && (
              <span className={`flex items-center gap-1 text-[clamp(15px,1.3vw,19px)] font-medium ${chosen ? "" : "text-ink-2"} ${wide ? "" : "justify-center"}`}>
                <span className="max-sm:hidden">More choices</span> <Icon name="chevron" className="size-[18px]" />
              </span>
            )}
          </span>
        </>
      )}
      {!tile && editing && <span className="text-2xl font-semibold text-ink-2">Add a phrase</span>}

      {editing && (
        <span className="absolute right-3.5 top-3.5 grid size-9 place-items-center rounded-full bg-accent text-on-accent">
          <Icon name={tile ? "pencil" : "plus"} className="size-[18px]" />
        </span>
      )}
    </button>
  );
}
