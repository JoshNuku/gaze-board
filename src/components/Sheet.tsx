import { useEffect, useRef, type ReactNode } from "react";

/** iOS-style modal sheet built on <dialog>, so focus trapping and Esc come for free. */
export function Sheet({ open, onClose, title, left, right, children }: {
  open: boolean; onClose: () => void; title: string; left?: ReactNode; right?: ReactNode; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      d.showModal();
      d.querySelector("h2")?.focus(); // start on the title, not the Cancel button
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto max-h-[90vh] w-[min(560px,94vw)] overflow-hidden rounded-[28px] bg-canvas p-0 text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)] open:animate-rise"
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-center px-5 pb-2 pt-5">
        <div className="justify-self-start">{left}</div>
        <h2 tabIndex={-1} autoFocus className="text-2xl font-bold tracking-[-0.02em] outline-none">{title}</h2>
        <div className="justify-self-end">{right}</div>
      </div>
      <div className="max-h-[calc(90vh-72px)] overflow-auto px-5 pb-6 pt-2">{children}</div>
    </dialog>
  );
}

export const SheetLink = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className="px-1 py-1.5 text-[17px] font-bold text-accent" />
);

export const Group = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section>
    {title && <h3 className="mx-1.5 mb-2 mt-5 text-sm font-semibold text-ink-2">{title}</h3>}
    <div className="divide-y divide-line overflow-hidden rounded-[18px] bg-surface">{children}</div>
  </section>
);

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: [T, string][]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 gap-0.5 rounded-xl bg-surface-2 p-[3px]">
      {options.map(([v, text]) => (
        <button
          key={v}
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-[9px] px-3.5 py-1.5 text-[15px] font-semibold transition-colors ${
            value === v ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
