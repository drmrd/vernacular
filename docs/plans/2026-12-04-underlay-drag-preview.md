# Underlay live drag preview

Issue #367, the live drag preview part only. Branch `feat/underlay-live-drag-preview`.

## Scope

- While the user drags a selected underlay (select tool, press on an already-selected
  underlay), the plan paints the underlay at its in-progress offset on every pointer move.
- Release still commits exactly one `moveUnderlay` through `session.dispatch`. Pointer moves
  dispatch nothing, so the drag adds no undo entries; one undo reverts the whole drag.
- `core` is unchanged: `moveUnderlay` and its handler already do the commit.

Owner decisions of 2026-12-04:

- Rotate and scale handles are not built here; they wait for #691 (one gesture primitive).
  No rotate or scale gesture exists today, so the move drag is the only gesture to preview.
- A calibrated underlay locks its scale. With no scale gesture in this branch there is
  nothing to refuse yet; the lock lands with the scale handle under #691.

## Design

- `editor/plan/underlay-move-drag.ts` (pure): the dragging state also carries the current
  `pointer` (`beginUnderlayMoveDrag` sets it to the origin). Add
  `updateUnderlayMoveDrag(state, pointer)` and
  `previewUnderlayMoveDrag(underlays: readonly DrawableUnderlay[], state)`. The preview
  returns the drawables with the grabbed underlay's `node.placement.offset` translated by
  `pointer - origin` (match on `UNDERLAY_NODE_PREFIX + underlayId`); every other field and
  every other underlay stay as they are. When idle, or when the delta is zero, it returns the
  input array itself (same reference) so the plan redraw effect stays quiet.
- `editor/plan/use-underlay-move.ts` (hook): hold the drag in React state (or a ref plus a
  state tick) so a pointer move re-renders. `onPointerMove` while dragging updates the
  pointer and returns true. `UnderlayMove` gains
  `previewUnderlays(underlays) => readonly DrawableUnderlay[]`. Release dispatches the single
  command and returns the state to idle, which clears the preview.
- `editor/plan/plan-view.tsx` (wiring, coverage-excluded): `buildScene` paints
  `inputs.underlayMove.previewUnderlays(underlayLayer.underlays)` in place of
  `underlayLayer.underlays`.
- `compose-pointer-handlers.ts`, `draw-underlay.ts`, and `edit-layer-scope.ts` need no change:
  the move chain already routes to `underlayMove`, `drawUnderlay` already paints from
  `node.placement`, and the layer scope already passes underlays through.

## Behaviors (one RED commit each)

1. Pure preview: after `beginUnderlayMoveDrag(origin, id)` and
   `updateUnderlayMoveDrag(state, pointer)`, `previewUnderlayMoveDrag(drawables, state)` paints
   the grabbed underlay with its offset moved by `pointer - origin`, leaves the other underlays
   untouched, and returns the input array itself when idle. Test file:
   `editor/plan/underlay-move-drag.test.ts` (retrofit the existing `beginUnderlayMoveDrag`
   `toEqual` to include `pointer`).
2. Hook: with `renderHook`, a press on the selected underlay, then pointer moves, makes
   `previewUnderlays` return the underlay at the moved offset and calls `session.dispatch`
   zero times; the release calls it exactly once with a `moveUnderlay` for the total delta and
   `previewUnderlays` returns its input again. Test file:
   `editor/plan/use-underlay-move.test.ts` (new). Fake session with a dispatch spy, a canvas
   with a stubbed `getBoundingClientRect`, identity viewport.
3. Journey (test(e2e)): load `e2e/fixtures/underlay.png`, select the underlay by clicking it,
   press on it and move the mouse without releasing. The plan canvas `toDataURL()` differs
   from the pre-press snapshot while the button is still down. After release, one undo
   restores the pre-press snapshot. Test file:
   `e2e/tests/journeys/move-underlay-live-preview.spec.ts` (new). Follow
   `show-underlay-on-active-floor.spec.ts` for loading and snapshots. Canvas data URLs only,
   so no screenshot baselines.
4. Paint: the plan canvas draws the dragged underlay at its live preview offset before the
   release (3119c9aff test, c383c3c46 feat, 0a8c2e0e6 refactor). Test file:
   `editor/plan/underlay-drag-preview-paint.test.tsx` (new).
5. Pointer capture: a press that grabs the selected underlay captures the pointer, and a
   pointer cancel ends the drag without a command and is forwarded through
   `compose-pointer-handlers.ts` (6cddecd12 test, 4f1d4b2f5 fix, then the empty refactor
   marker). Test files: `editor/plan/use-underlay-move.test.ts` and
   `editor/plan/compose-pointer-handlers.test.ts`.

## File fence

- `editor/plan/underlay-move-drag.ts`, `editor/plan/underlay-move-drag.test.ts`
- `editor/plan/use-underlay-move.ts`, `editor/plan/use-underlay-move.test.ts` (new)
- `editor/plan/plan-view.tsx` (the `buildScene` line only)
- `editor/plan/underlay-drag-preview-paint.test.tsx` (new)
- `editor/plan/compose-pointer-handlers.ts`, `editor/plan/compose-pointer-handlers.test.ts`
- `e2e/tests/journeys/move-underlay-live-preview.spec.ts` (new)
- Stop and report before touching anything else, `core/` included.

## Out of scope

- Rotate and scale handles, and the calibrated scale lock (#691).

## Verify

- `pnpm vitest run editor/plan/underlay-move-drag.test.ts editor/plan/use-underlay-move.test.ts`
- `pnpm exec playwright test e2e/tests/journeys/move-underlay-live-preview.spec.ts`
- `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
