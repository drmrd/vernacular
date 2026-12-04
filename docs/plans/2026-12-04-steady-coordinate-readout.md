# Steady coordinate readout

Issue: #1241, "The bottom bar mouse coordinates move when their values change." No ADR.

## Problem

`CoordsReadout` (`editor/shell/coords-readout.tsx`) renders one text run, `formatCoords(world, preferences)`, inside the
`.status-bar__coords` span. That span reserves `min-width: 11ch` with tabular figures (`editor/shell/status-bar.css`).
The text is wider than 11ch for most values ("-12.34 m, -5.67 m" is 17 characters), its length changes with the
metric form (mm, cm, m), the imperial fraction, and the minus sign, and the readout renders nothing when the pointer
leaves the canvas. The x and y values move against each other, and the whole group pushes Snap and Units sideways.

## What changes

1. `editor/plan/format-coords.ts` gains two pure functions next to `formatCoords` (which stays for any other caller):
   - `coordinateCells(world, preferences)` splits each axis into a sign and a magnitude:
     `{ x: { sign, magnitude }, y: { sign, magnitude } }`. The magnitude is `formatAdaptiveLength(Math.abs(v))`.
     The sign is the typographic minus `"−"` for a negative value whose magnitude prints as non-zero, and `''`
     otherwise, so a value that rounds to zero never shows a minus.
   - `coordinateReserve(preferences)` returns the widest magnitude strings the readout prints in that unit system,
     for any value under 1000 m or 1000 ft (the plan can zoom out past the 100 m `MAX_LENGTH_MM` ceiling, so three
     integer digits are reserved). Metric returns one string per adaptive form, `['999.99 m', '99.9 cm', '99 mm']`.
     Imperial returns the feet-and-inches reading of 1000 ft less one precision step, built through
     `formatAdaptiveLength` so it follows `imperialLengthPrecision` (`999'11 7/8"` at the default eighth-inch
     fraction). Named constants, no magic numbers.
2. `CoordsReadout` renders an x cell and a y cell separated by `, `. Each cell has a sign slot and a magnitude slot.
   Each slot stacks its live text over `aria-hidden` reserve ghosts (`visibility: hidden`) in one CSS grid area, so
   the slot is as wide as its widest reserve and never depends on the live value. The sign slot's ghost is the
   minus sign; the magnitude slot's ghosts are `coordinateReserve(preferences)`. The magnitude is right-aligned so
   the unit symbol stays put. With the pointer off the canvas the component still renders both cells, with empty
   live text, so the footprint does not collapse.
3. `editor/shell/status-bar.css` gains the cell rules: an inline grid per slot, every child in `grid-area: 1 / 1`,
   ghosts `visibility: hidden`, `font-variant-numeric: tabular-nums`, `white-space: nowrap`, magnitude
   `justify-items: end` (or `text-align: end`). The existing `.status-bar__coords` rule keeps its tabular figures;
   its `min-width: 11ch` may drop once the cells reserve the width, and the first test in
   `status-bar.css.test.ts` is updated in the same RED step if it does.

## Behaviors, in order

1. `coordinateCells` splits a point into per-axis sign and magnitude: `{ x: -1000, y: 2000 }` in metric gives
   x `{ sign: '−', magnitude: '1.00 m' }` and y `{ sign: '', magnitude: '2.00 m' }`, and `-0.3` mm gives no sign.
   Test file: `editor/plan/format-coords.test.ts`.
2. `coordinateReserve` returns the widest magnitudes for the unit system: the metric list above, and for imperial at
   the default precision `["999'11 7/8\""]`; a sweep of magnitudes under the bound shows every printed magnitude no
   longer than the longest reserve of the same unit symbol. Test file: `editor/plan/format-coords.test.ts`.
3. The readout's footprint does not depend on the value: rendering `CoordsReadout` for two points of different
   widths and signs, and for no pointer, gives the same cells, slots, and reserve ghosts, with only the live text
   differing; the status-bar CSS stacks each slot's live text and ghosts in one grid area. Test files: new
   `editor/shell/coords-readout.test.tsx` and `editor/shell/status-bar.css.test.ts`.

## File fence

- Implementation: `editor/plan/format-coords.ts`, `editor/shell/coords-readout.tsx`, `editor/shell/status-bar.css`.
- Tests: `editor/plan/format-coords.test.ts`, `editor/shell/coords-readout.test.tsx` (new),
  `editor/shell/status-bar.css.test.ts`, `editor/shell/coords-readout.stories.tsx` (its play functions look up
  `'1.00 m, 2.00 m'` and `"3', 4'"` as one text node, which the split cells break; match on the readout's text
  content instead).
- Out of fence: `core/units/*` (the formatter is not changed), `editor/shell/status-bar.tsx`, the e2e tree.

## Verification

- `pnpm vitest run editor/plan/format-coords.test.ts editor/shell/coords-readout.test.tsx editor/shell/status-bar.css.test.ts`
- `pnpm typecheck && pnpm lint && pnpm format:check`
- Storybook: `Editor/CoordsReadout` Metric and Imperial play functions pass. Their committed baselines are linux only
  (`e2e/stories/__screenshots__/editor-coordsreadout--{metric,imperial}-linux.png`) and change with the new
  layout; refresh them from CI with `--update-snapshots=all`, do not hand-make them. The `Editor/StatusBar` story
  passes a plain span for coords, so its baseline should not change.
- By hand in `pnpm dev`: move the cursor across the origin and through mm, cm, and m (or fractional inches); the
  x value, the y value, Snap, and Units hold still, and leaving the canvas does not shift Snap or Units.
