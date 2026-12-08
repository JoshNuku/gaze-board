import { useEffect, useState } from "react";
import { isMenu, TILE_ICONS, type IconName, type Tile, type Tone } from "../lib/boards";
import { Icon } from "./Icon";
import { Group, Sheet, SheetLink } from "./Sheet";
import { VoiceRecorder } from "./VoiceRecorder";

const TONES: [Tone, string, string][] = [
  ["say", "var(--accent)", "Blue"],
  ["yes", "var(--yes)", "Green"],
  ["no", "var(--no)", "Red"],
  ["alert", "var(--alert)", "Urgent"],
];

export function EditorSheet({ tile, open, menuName, onClose, onSave, onRemove, clipKey, hasClip, onClipsChanged, canRemove = true }: {
  tile?: Tile; open: boolean; menuName?: string; onClose: () => void; onSave: (t: Tile) => void; onRemove: () => void;
  clipKey: string; hasClip: boolean; onClipsChanged: () => void; canRemove?: boolean;
}) {
  const menu = tile && isMenu(tile);
  const [label, setLabel] = useState("");
  const [say, setSay] = useState("");
  const [icon, setIcon] = useState<IconName>("chat");
  const [tone, setTone] = useState<Tone>("say");

  useEffect(() => {
    if (!open) return;
    setLabel(tile?.label ?? "");
    setSay(tile && !isMenu(tile) ? tile.say : "");
    setIcon(tile?.icon ?? "chat");
    setTone(tile && !isMenu(tile) ? tile.tone ?? "say" : "say");
  }, [open, tile]);

  const save = () => {
    const l = label.trim();
    if (!l) return;
    onSave(menu ? { ...tile, label: l, icon } : { label: l, say: say.trim() || l, icon, tone });
  };

  return (
    <Sheet open={open} onClose={onClose} title={tile ? "Change box" : "New box"}
      left={<SheetLink onClick={onClose}>Cancel</SheetLink>}
      right={<SheetLink onClick={save} disabled={!label.trim()}>Save</SheetLink>}>
      <Group>
        <label className="block px-4 py-3">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Words on the box</span>
          <input value={label} maxLength={32} onChange={(e) => setLabel(e.target.value)}
            className="w-full bg-transparent py-0.5 text-[19px] outline-none" />
        </label>
        {!menu && (
          <label className="block px-4 py-3">
            <span className="mb-1 block text-sm font-semibold text-ink-2">What it says out loud</span>
            <textarea rows={2} value={say} onChange={(e) => setSay(e.target.value)} placeholder={label}
              className="w-full resize-none bg-transparent py-0.5 text-[19px] outline-none placeholder:text-ink-2/60" />
          </label>
        )}
      </Group>
      {!menu && <VoiceRecorder clipKey={clipKey} has={hasClip} onChange={onClipsChanged} />}
      {menu && <p className="px-4 pt-3 text-[15px] text-ink-2">This tile opens the “{menuName}” choices. Open it to edit those phrases.</p>}

      <Group title="Icon">
        <div className="grid grid-cols-6 gap-1.5 p-3 sm:grid-cols-8">
          {TILE_ICONS.map((k) => (
            <button key={k} aria-label={`${k} icon`} aria-pressed={icon === k} onClick={() => setIcon(k)}
              className={`grid aspect-square place-items-center rounded-xl ${icon === k ? "bg-accent-soft text-accent" : "text-ink-2 hover:bg-surface-2"}`}>
              <Icon name={k} />
            </button>
          ))}
        </div>
      </Group>

      {!menu && (
        <Group title="Colour">
          <div className="flex gap-3 px-4 pt-3.5">
            {TONES.map(([k, c, n]) => (
              <button key={k} aria-label={n} aria-pressed={tone === k} onClick={() => setTone(k)} style={{ background: c, outlineColor: c }}
                className={`size-10 rounded-full shadow-[inset_0_0_0_3px_var(--surface)] ${tone === k ? "outline-3 outline-offset-1" : ""}`} />
            ))}
          </div>
          <p className="px-4 pb-3.5 pt-2 text-[15px] text-ink-2">The last colour is for urgent phrases. It plays a chime before speaking.</p>
        </Group>
      )}

      {tile && !menu && canRemove && (
        <Group title=" ">
          <div className="px-4 py-3.5">
            <button className="font-semibold text-no" onClick={onRemove}>Remove this box</button>
          </div>
        </Group>
      )}
    </Sheet>
  );
}
