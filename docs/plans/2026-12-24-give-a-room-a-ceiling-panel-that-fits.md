# Give a Room a Ceiling Panel That Fits Implementation Plan

> Each cycle runs red, green, blue: a failing test, the smallest code that passes it, a review, then a `refactor:` commit or an empty marker commit.

**Goal:** "Panel" gives a panel that is drawn. Where the walls leave no place for a shape, the menu says so and adds nothing.

**Now:** `panel` in `editor/paint/ceiling-shapes.ts` moves the outline of the room in by one distance (600 mm, or a third of the narrowest width) and stores the result unchecked. It can cross itself, and in a sliver between walls it has no corner at all. "Divide the ceiling" makes no part in such a sliver, and an area with no parts is stored that no list shows. The menu has no way yet for a shape that cannot be made.

**Design**

- A panel with a problem (`outlineProblem`) is tried again at two thirds of the inset before. There are six tries, the first one included. The first panel without a problem is taken, and all its corners store the inset of that try. A room whose first try is good keeps the inset it has now.
- With no good try, `parts` gives `[]`. The menu shows any shape that makes no part here the way the inspectors show an unavailable button (`AddPorchPartButton`): `aria-disabled`, still reached with the arrow keys, with the reason under it as its accessible description. A press does nothing and the menu stays open.

**Defaults taken**

- One reason for each shape and surface: "The walls here leave no place for this shape." It is true for a panel, for a division with no wall across, and outdoors.
- The entry stays in the list and is not hidden, so the user learns why it is missing.
- The rule holds for every shape, because "Divide the ceiling" stores an empty area for the same cause.
- Left for an issue: the largest piece inside a border, which would also serve the rooms that get no panel.
- ADR-0326 stays: it names no inset. No schema change.

**Constraints:** commit with `--no-verify` after eslint, prettier, typecheck, and commitlint; no trailers; scoped test runs through `heavy.sh`; no em-dashes; US spelling. A move of lines that the RED tests do not run goes into the `refactor:` commit.

**Invented rooms** (walls 100 mm thick unless given, counterclockwise corners in mm)

- _Sliver house_: 6000 by 4000 from (0, 0), south wall 450 thick, a wall `long` (0, 0) to (6000, 600) and a wall `cross` (5000, 4000) to (500, 0), both 50 thick. The sliver holds (650, 150); the thin room beside it holds (3000, 250). No other room holds either point, so the pick does not depend on the order of the rooms.
- _Stepped room_: `south` (0, 0) to (4000, 0), 210 thick; then (5000, 0), (1200, 4600), (0, 4600). It has 13.2 square meters and a step of 55 mm in its south side.

### Cycle 1: A shape that the walls leave no place for says so and adds nothing

- **Test files:** new `editor/paint/shapes-in.test.ts`; new `editor/elements/room/room-inspector-shape-with-no-place.test.tsx`; `editor/plan/finish-area-parts.test.tsx`. Support: `room-inspector-walls-test-support.ts` and `room-inspector-ceiling-areas-test-support.ts` in `editor/elements/room/` (the sliver house, and an optional point that picks the room; without it they work as now).
- **Implementer may touch:** `editor/paint/finish-area-shapes.ts`, `editor/plan/add-shape-menu.tsx`, `editor/plan/finish-area-parts.tsx`, `editor/plan/finish-areas-section.css`, `editor/elements/scope-areas.tsx`.
- **Public signatures:** `StartingShape` gains `unavailableReason?: string | undefined`; `finish-area-shapes.ts` exports `shapesIn(shapes: readonly StartingShape[], context: ShapeContext): StartingShape[]`, the same shapes in the same order, each that makes no part in the context with the reason.
- **RED cases:**
  1. `shapesIn(startingShapes('room-ceiling'), { faces: WALLS, ceiling: CEILING })` gives no reason. With `ceiling: { ...CEILING, walls: [] }`, "Divide the ceiling" has the reason and "Border" has none. Do not assert "Panel" here; it changes in cycle 2.
  2. Room inspector, sliver, "Ceiling", "An area", "Add an area": the entry "Divide the ceiling" has `aria-disabled="true"` and the reason as its accessible description. "Border" has neither. A click on the entry stores no area and leaves the menu open. "Border" still adds its area.
  3. `renderAreas` with a shape that has an `unavailableReason`: the same entry in "Add a part", and a click calls no `onUpdate`.
  4. A chosen part with the problem `too-few-corners` shows "This shape has fewer than three corners, so it is not drawn." and not the line about crossing. Without the problem the line is absent.
- **Sweep:** none; the new field is optional, and raw `startingShapes` lists keep working.
- **GREEN:** `shapesIn` calls `parts(context)` and adds the reason when the list is empty. `ScopeAreas` passes `shapesIn(SHAPES[target.kind][on], context)`, which reaches both menus. In `AddShapeMenu` the reason is a `span` (`finish-section__hint` and a new class) after the button in its `li`, tied with `useId` and `aria-describedby`, outside the button so that it is not dimmed; the class gives it the inline padding of a row. In `finish-areas-section.css`, cancel the hover of an unavailable entry as `texture-swatch.css` does: `.finish-areas__shape[aria-disabled='true']:hover { background: transparent; color: inherit; }` and `[data-design-language='arris'] .finish-areas__shape[aria-disabled='true']:hover::before { border-color: transparent; }`. The second rule is only as specific as the hover rule in `menu-surface.css`, so `add-shape-menu.tsx` must keep importing `menu-surface.css` first, as it does now. One more `hasProblem` line in `FinishAreaParts`.
- **Checks:** the three files, `editor/paint/finish-area-shapes*`, `editor/plan/finish-area*`, `editor/elements/{room,wall}/*area*`, `editor/design-system/css-literal-guard.test.ts`, typecheck, eslint, prettier.
- **Commits:** `test: expect a shape that the walls leave no place for to say so and add nothing`, then `fix: say why a shape has no place in a finish area instead of adding an empty one`

### Cycle 2: "Panel" moves closer to the walls until it fits

- **Test files:** new `editor/paint/ceiling-panel.test.ts`; `room-inspector-ceiling-areas.test.tsx` and `room-inspector-shape-with-no-place.test.tsx` in `editor/elements/room/`, with the stepped room in the ceiling support file.
- **Implementer may touch:** `editor/paint/ceiling-shapes.ts`; `core/index.ts` (export `outlineProblem` beside `faceExtent`).
- **Public signatures:** no new one in the editor. `parts({ faces: [], ceiling })` of the shape `panel` gives one `{ kind: 'ceiling-outline', corners }` or `[]`; each corner has `inMm`. `CeilingPlan` is `{ outline, holes, walls }`, and a wall is `{ from, to, face, name, lengthMm }`; build one with a wall for each edge of the outline, `side: 'left'`.
- **RED cases:**
  1. Inspector, stepped room, "Panel": six corners at (249, 304), (4199, 304), (4199, 249), (4472, 249), (1083, 4351), (249, 4351), rounded; neither "not drawn" nor "crosses itself" is shown. Today it has five corners, 298 mm in, and crosses itself.
  2. Inspector, sliver house: "Panel" is unavailable with the reason in the sliver (today it stores no corner) and in the thin room (today it crosses itself).
  3. Unit, the last try: outline (0, 0), (3500, 0), (3500, -2000), (5000, -2000), (1000, 4500), (0, 4500) gives six corners with `inMm` 500 × (2/3)⁵, about 65.84.
  4. Unit, no seventh try: outline (0, 0), (4000, 0), (4000, -2000), (5000, -2000), (2000, 4500), (0, 4500) gives `[]`; a seventh try would fit at 29 mm.
  5. Guard, green today: the 4000 mm square `CEILING` keeps `inMm` 600. The cases `PANELS` in the inspector suite stay as they are.
- **Sweep:** none; no other test or story lays a panel in a room whose first try fails.
- **GREEN:** give the inset to a function for one try, and stop at the first good one. `panelCorner` gives the place in the plan with each stored corner, and `outlineProblem` reads the places of the corners that are stored, not all crossings: in the sliver every corner is dropped. Name the number of tries and the ratio as constants. Do not move `sidesWithRoom` or `insetOfPanel`.
- **Checks:** the three files, `editor/elements/room/room-inspector-ceiling*`, `editor/paint/finish-area-shapes*`, typecheck, eslint, prettier.
- **Commits:** `test: expect a panel on a ceiling to move closer to the walls until it fits`, then `fix: move a panel on a ceiling closer to the walls until it does not cross itself`

## After the cycles

- **Pictures:** no story changes its picture. `NoAreaYet` opens the menu with shapes that all have a place, and `PanelOnACeiling` is a square that keeps 600 mm. The unavailable entry has no story; one new story in `finish-areas-section.stories.tsx` with an open menu would show it.
- **Journeys:** none presses "Panel". The random probes of the review run again, and their counts go into the lane result.
