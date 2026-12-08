/** The board's cross layout, shared by the board, eye setup and practice so targets sit in the same places. */
export const BOARD_GRID =
  "grid min-h-0 flex-1 grid-cols-[1fr_1.05fr_1fr] grid-rows-[1fr_1.25fr_1fr] gap-2.5 px-3 pb-3 md:gap-3.5 md:px-6 md:pb-6 [grid-template-areas:'up_up_up'_'left_center_right'_'down_down_down']";
export const AREA = {
  up: "[grid-area:up]", down: "[grid-area:down]", left: "[grid-area:left]", right: "[grid-area:right]", center: "[grid-area:center]",
} as const;
export const DIR_WORD = { up: "top", down: "bottom", left: "left", right: "right" } as const;
