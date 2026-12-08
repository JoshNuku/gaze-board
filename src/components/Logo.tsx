/**
 * Abstract mark: a disc split into four, the way the board is split into four
 * boxes. One quarter is lit and lifted, like the box the light is on.
 */
export const LOGO_PATHS = {
  dim: [
    "M20.4 20.4H9.4A11 11 0 0 1 20.4 9.4Z",
    "M20.4 23.6V34.6A11 11 0 0 1 9.4 23.6Z",
    "M23.6 23.6H34.6A11 11 0 0 1 23.6 34.6Z",
  ],
  lit: "M24.4 19.6V6.6A13 13 0 0 1 37.4 19.6Z",
};

export function Logo({ className = "size-11" }: { className?: string }) {
  return (
    <svg viewBox="8.6 5.8 29.6 29.6" className={className} aria-hidden="true">
      <g fill="var(--accent)" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round">
        {LOGO_PATHS.dim.map((d) => <path key={d} d={d} opacity=".32" />)}
        <path d={LOGO_PATHS.lit} />
      </g>
    </svg>
  );
}
