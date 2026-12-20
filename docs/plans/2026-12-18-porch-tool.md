# Plan: the Porch tool, a straight porch drawn by two corners against the house (#1515)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One branch. It can land as one pull
> request, or as three (cycles 1 to 9, 10 to 13, 14 to 18).

Branch `feat/draw-a-porch-with-the-porch-tool`, from `origin/main` at e98dea8ab. Spec: `docs/specs/2026-12-11-porch-views.md`, sections 3.3 (the Porch tool), 3.5 (moving and resizing), 8 (the editor entry, "Add steps"), 9 (the four core functions), 11.1 (L-shaped and wrap-around porches), and decisions 4, 5, and 6. Also `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.2 and 4.4 (the porch model and its rules), 12.1 (tools), and 13 (period presets). The porch-views plan `docs/plans/2026-12-11-porch-views.md`, pull request 5 (its cycles 22 to 27), sketched this work; this plan replaces that sketch. Prior rulings: ADR-0272 (the tool registry), ADR-0273 (a registered tool shows its feedback through one context and owns its keys), ADR-0274 (the Roof tool, two corners that snap to wall faces), ADR-0275 (the Chimney tool), ADR-0259 and ADR-0260 (the porch rules, and one outline command that carries the steps), ADR-0276 (the porch inspector adds and removes a flight with its own commands), ADR-0245 (convex bodies), ADR-0115 (keyboard authoring), ADR-0155 (the keyboard and command model), ADR-0264 (an element kind has an editor entry), ADR-0227 (a control gives its reason), ADR-0111 (story coverage), ADR-0225 (green proof). This plan's records: ADR-0287 (the Porch tool, the starting flight, and "Add steps") and ADR-0289 (handles that an element editor defines), with the spec edits they explain. Related: #1569 and #1564 (L-shaped and wrap-around porches, designed in parallel), #1336, #1512 and #1528 (the tool contract, and handle edits that move into the select tool), #1552 (handles on a selected roof), #79.

The documents `2026-12-07-porch-core.md`, `2026-12-17-porch-inspector.md`, and `2026-12-17-tool-registry.md` are plans, under `docs/plans/`. No spec has those names.

## Goal

The tools panel has a Porch tool. With it a user draws a rectangle by two corners against the house. The corners snap to the outer faces of walls as the Roof tool's do. Each edge that lies on a wall face is attached and the others are open. The porch takes its columns, piers, railing, roof, and deck drop from the porch preset of the floor's period, has one flight on the open edge that faces away from the house, is selected, and is one undo step. The same porch can be drawn from the keyboard, the plan's live region says "Porch placed", and the porch has its proxy in the accessible overlay.

"Add steps" in the porch inspector, pressed with the pointer, arms one placement: the plan marks the open edges, and a click on one adds a flight centered on the click. A selected porch shows corner and edge handles. A drag of one keeps the outline a rectangle, marks the edges again, fits the steps, and is one undo step. A focused handle moves with the arrow keys.

The tool is one registry entry on the porch editor. It adds no branch to a switch on tool ids. Its outline input ends in one function that takes any list of corners, so #1569 can add a corner-by-corner or rectangle-by-rectangle input without changing what places the porch.

## Facts this plan rests on

Each was read on this branch at e98dea8ab.

- A porch is a `Porch` on `Floor.porches?` (`core/model/porch.ts`, `core/model/types.ts`): `outline: PorchEdge[]` (a closed, strictly convex loop, each edge `{ id, start, kind: 'attached' | 'open', roofEdge? }`), `deckDrop`, `plateHeight?`, `wallTie?`, `supports?: { shape, columnWidth, maximumSpacing, pierHeight, pierWidth }`, `railing?: { height }`, `steps: PorchSteps[]`, `roof?: { pitch, overhang }`.
- The commands exist (`core/commands/handlers/porch-commands.ts`): `addPorch(floorId, porch)` (`floor/add-porch`), `setPorchOutlineAndSteps(floorId, porchId, { outline, steps })`, which coalesces onto an earlier outline command for the same porch, and `addPorchSteps(floorId, porchId, steps)`, which never coalesces (ADR-0276). The handlers refuse a porch that breaks a rule and roll back.
- The core helpers exist: `createPorch` (`core/porch/create-porch.ts`), `withAttachedEdges(edges, walls)` (`core/porch/porch-attachment.ts`), `stepsFittedTo(porch, outline)` (`core/porch/porch-steps-fit.ts`), `withNewPorchSteps(porch)` (`core/porch/new-porch-steps.ts`, the middle of the longest open edge with no flight, 1200 mm wide or the edge length, treads 280 mm; it takes no place yet), `acceptedPorch` and `porchWithOutlineAndSteps` (`core/porch/porch-rules.ts`), `DEFAULT_PORCH_SUPPORTS`, `DEFAULT_PORCH_RAILING`, `DEFAULT_PORCH_ROOF` (`core/porch/porch-parameters.ts`), and `edgeKindsForForm(outline, form)` (`core/roof/roof-form.ts`).
- Not built yet: `core/registries/porch-presets.ts`, `startingPorch`, the `at` argument of `withNewPorchSteps`, any porch tool, and any handle code for a registered element kind. The roof handles are #1552, open, milestone 1.0. No roof handle code exists to reuse.
- The roof presets registry is the pattern for the porch presets: `core/registries/roof-presets.ts` (`createRegistry(version, entries)`, an `unknown` fallback, `roofPresetFor(period)`). `resolvePeriod(project, floorId)` is in `core/architecture-era/resolve-period.ts`. The period ids are `colonial`, `early-republic`, `antebellum`, `victorian`, `edwardian`, `interwar`, `postwar`, `contemporary`, `unknown` (`core/registries/periods.ts`).
- `floorStoryCover(project, floorId)` (`core/roof/floor-story-cover.ts`) reads the room outer polygons through `deriveFloorPlanGeometry`. `clipConvexPolygon` and `halfPlaneLeftOf` are in `core/geometry/convex-clip.ts`, and `polygonArea` in `core/geometry/polygon.ts`.
- `porchEditor` (`editor/elements/porch/porch-editor.ts`) has an `Inspector` and no `tool`. `ElementEditor` (`editor/elements/element-editor.ts`) has `kind`, `Inspector`, `measure?`, `anchor?`, `moveGhost?`, and `tool?`, and no handles. `BUILTIN_TOOLS` (`editor/tools/builtin-tools.ts`) is `[selectTool, ...each editor's tool in editor order, calibrateTool]`. `porchEditor` is last in `BUILTIN_ELEMENT_EDITORS`, so a porch tool lands after `draw-roof`. `calibrateTool` has no `chip`, and the panel shows no chip for it.
- The chips today: Draw is Wall (0), Opening (1), Roof (2). Period is Fireplace (0, placeholder), Chimney (1), Stairs (2). Annotate is Dimension (0), Label (1, placeholder). No Porch placeholder exists in `TOOL_PLACEHOLDERS` (`editor/tools/tool-sections.ts`).
- The Roof tool's two-corner input started in the roof folder with roof names, though its logic names no roof. This plan moves it to `editor/plan/`, where the Porch tool and the Roof tool share it:
  - `editor/plan/outline-corners.ts` (first `editor/elements/roof/roof-corners.ts`): `OutlineCorner { point, along? }`, `rectangleFromCorners`, and `OutlineCorners` (`first`, `candidate`, `setCandidate`, `show`, `drop`, and more).
  - `editor/plan/use-outline-corners.ts` (first in `editor/elements/roof/use-roof-tool.ts`): `useOuterOutlines(floorId)`, `useCornerSnap(floorId)` (tolerance `preferences.pixelRadius / viewport.scale`, off when snapping is off), and `useOutlineCorners(floorId)` (candidate at the plan origin, dropped on a floor change and when feedback is shown from elsewhere). `useShowRoofLinesOnArming` stays in `editor/elements/roof/use-roof-tool.ts`.
  - `editor/plan/use-corner-tool-keys.ts` (first `editor/elements/roof/use-roof-tool-keys.ts`): `CornerToolActions` and `useCornerToolKeys`. Escape drops the corners set, Enter sets a corner, the arrows move the candidate. `editor/plan/use-corner-tool-pointer.ts` does the same for the pointer, and `editor/plan/use-rectangle-tool.ts` (`useRectangleTool`) joins them into a tool that draws a rectangle by two corners.
  - `roofRectangleCorners(rectangle)` (`core/roof/rectangle-roof.ts`) turns two corners and an optional `along` direction into four corners, so a rectangle follows a canted wall face.
- The shared parts of ADR-0273 stand as the chimney plan lists them: `useToolFeedback()` with `show`, `moveOutline`, `clear`, `transient`; `ToolFeedbackLayer` (`editor/plan/tool-feedback-layer.tsx`) draws one outline polygon (`plan-tool-outline`) and one candidate (`plan-authoring-candidate`), and has a story file; `useArmedToolKeydown`, `keyBelongsElsewhere`, `claimKeystroke` (`editor/plan/keyboard-guard.ts`); `nudgeCandidate`, `CANDIDATE_STEP_MM` 100, `candidateSentence` (`editor/plan/keyboard-candidate.ts`); `useEscapeToSelect` leaves any tool but Select on an unclaimed Escape; the registered tool runs last in the pointer chain.
- The feedback has one outline and no way to mark separate segments, so marking the open edges of a porch needs a new field.
- Handle edits today are always-mounted hooks in `editor/plan/` (`use-wall-editing.ts`, `use-opening-resizing.ts`, `use-furniture-editing.ts`, `use-stair-editing.ts`), composed in `entityPointerDown` of `editor/plan/compose-pointer-handlers.ts` ahead of the selection move. Each dispatches once on release. `draw-plan.ts` paints a handle with `drawEndpointHandle` (radius 5 px). #1528 moves these into the select tool machine later.
- A porch is already moved by the shared `translate` (`porchKind` in `core/scene/porch-kind.ts`), already has a proxy option named "Porch N" in the accessible overlay, and its deck and steps are drawn below the walls, so "Roof lines" hides only its roof lines.
- `coalesceMatchingParams` merges any two outline commands for the same porch, as `moveStair` does. A handle drag opens its own undo step (decision 9), so two drags in a row stay two steps.
- "Add steps" (`editor/elements/porch/porch-steps-list.tsx`, `porch-steps-props.ts`) dispatches `addPorchSteps` at once for the pointer and the keyboard alike, and is unavailable with the reason "No open side has room for steps" when no open edge has room for one more flight. An open edge can hold more than one flight wherever a free stretch has room (owner decision for 0.5.0).
- Test support: `mountRoofTool` (`editor/elements/roof/roof-tool-test-support.tsx`) mounts the tool rail and the plan over an invented story 8000 by 6000 mm and returns the session, the selection, `dispatched()`, and the plan pointer (`moveTo`, `pressAt`, `tapAt`, `holdSpace`, `changeActiveFloor`, `outlineCorners`, `candidate`). `liveRegionText`, `pressEscape`, and `planNotice` are in the roof support too. `editor/elements/porch/porch-inspector-test-support.tsx` mounts the inspector. `e2e/tests/journeys/support.ts` has `gotoEditor`, `armTool`, `drawClosedRoom`, `CLOSED_ROOM`, and `selectors`.
- The highest ADR on this branch is ADR-0279. This plan has no ADR number assigned to it.

## Global constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests (stories land here too, they are test-side files for `rgb:audit`), one `feat:` or `fix:` commit that touches no test or story file, then one `refactor:` commit, or `git commit --allow-empty -m "refactor: mark the <name> cycle blue"` when the review finds nothing. `test(e2e):` and `docs:` commits stand outside the cycle.
- The instructions for every GREEN step end with `pnpm vitest run editor app scripts tests/architecture`, and add `core` in a cycle that touches `core/`. That run holds the repository guards: story coverage, the import-cycle test, and the tool-id reader test.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers except -1, 0, 1, 2, 100 (tests, stories, and registries are exempt).
- `core/` imports no React and no Three.js. Every change to the project goes through `session.dispatch(command)`. Selection, the active tool, and tool feedback are session state, not commands.
- No schema change and no migration. The document stores the preset's values and never a preset id.
- Every new component `.tsx` gets a co-located story in the RED commit of its cycle, or an entry with a reason in `scripts/story-coverage/uncovered-components.ts` (ADR-0111).
- No new branch on a tool id in `editor/plan/` or `editor/tools/`. The ids `draw-porch` and `place-porch-steps` appear only in `editor/elements/porch/` and in tests.
- Move shared code, do not copy it. `pnpm dup` runs with a threshold of zero. The roof files import what moves, and every roof test passes unchanged.
- Test buildings are invented: a story 8000 by 6000 mm with a front wall along y = 0, porches 6000 by 2400 mm. No real house.
- US English. No em-dashes. No internal shorthand. No other product names. Cite issues by number only.

## Decisions this plan makes

1. **The tool.** Id `draw-porch`, label "Porch", icon `Bank` from `@phosphor-icons/react` (columns under a pediment), cursor `crosshair`, chip in the Draw section at order 3, after Roof. It lives on `porchEditor.tool`.
2. **The input ends in a list of corners.** The tool turns its two corners into four with `roofRectangleCorners`, then calls one core function that takes `corners: readonly Point[]`. Nothing after the input assumes four corners, so #1569 adds an input and not a second placement path. `startingPorch` takes the same list, which widens the porch-views plan's four-tuple.
3. **The two-corner input becomes shared.** The roof's corner state, snap, and keys move from `editor/elements/roof/` to `editor/plan/` under neutral names (contract below). The move happens in the GREEN of the first cycle that needs it, as the chimney plan moved two roof helpers.
4. **The placement comes from core.** `porchPlacement(project, floorId, corners)` reads the floor's walls and rooms and the effective period, and returns the porch or names why not. The hook only wires it. The command carries the built porch, so it replays the same anywhere.
5. **The starting flight faces away from the house.** It goes to the middle of the longest open edge that shares no corner with an attached edge, and to the longest open edge when every open edge touches one or none is attached. On a porch drawn along one wall this is the edge opposite the wall, as #1515 says. On a wide, shallow porch the spec's rule ("the longest open edge") gives the same edge. They differ only on a porch deeper than it is wide (owner ruling 2).
6. **The tool stays armed** after a porch is placed, and the new porch is selected, as with roofs. Escape with a first corner set drops it; at rest it is not claimed, so `useEscapeToSelect` returns to Select. Arming the tool leaves "Roof lines" as it is: the deck and steps show without it.
7. **Steps placement is a second tool of the porch kind, with no chip.** Id `place-porch-steps`, label "Add steps", cursor `crosshair`, no `chip`, as `calibrateTool` has none. `ElementEditor` gains `secondaryTools?: readonly ToolEntry[]`, "tools of the kind that a control other than a chip arms", and `BUILTIN_TOOLS` reads them after the kind's `tool`. A pointer press of "Add steps" arms it; keyboard activation (a click with `detail === 0`) still adds the flight at once. One click on an open edge of the selected porch adds a flight and returns to Select. A click elsewhere adds nothing, shows a notice, and keeps the placement. Escape is unclaimed, so `useEscapeToSelect` ends it.
8. **The plan marks the open edges through the tool feedback.** `ToolFeedback` gains `marks?: readonly (readonly [Point, Point])[]`, drawn by `ToolFeedbackLayer` as lines with `data-testid="plan-tool-mark"`. The feedback context stays the one channel of ADR-0273.
9. **Handles are a seam of the element editor, not porch code in `editor/plan/`.** `ElementEditor` gains `handles?: ElementHandles`. One kind-neutral hook in `editor/plan/` draws the handles of the single selected element, runs a drag ahead of the selection move, and dispatches the editor's command on each move (a live 3D update; the first command of a drag opens an undo step and the later ones coalesce with it, so each drag is one undo step, and Escape or a pointer cancel undoes it). #1552 then gives the roof its handles by filling the same field, and #1528 moves the host into the select tool machine with the other handle edits.
10. **Handles keep the porch a rectangle.** Core gives a rectangle's four corner and four edge handles, and none for an outline that is not a rectangle (a file can hold one, and #1569 will). An edge handle moves its edge along its normal; a corner handle moves the two edges that meet there. The handle point snaps to wall faces with the tool's corner snap, so a resize can land an edge on a wall and attach it. A drag that would flip or collapse the rectangle (a side at or below 1 mm) stops at the last outline that held.
11. **Handles work from the keyboard through proxies.** While one element with handles is selected, the accessible overlay has one button for each handle, named by compass side, for example "Northeast corner of Porch 1" and "South edge of Porch 1". An arrow key on a focused handle moves it 100 mm, Shift 1000 mm, as the selection nudge does (`editor/plan/selection-key-actions.ts`). The keys are claimed, so they do not also nudge the whole porch. The buttons stand in one element with the role `application`, named "Handles of Porch 1", so that a screen reader passes the arrow keys to them, and each is described as "Arrow keys move it, with Shift by more". The size sentence uses the units of the project and `formatAdaptiveLength`, for example "Porch 6.00 m by 2.50 m". A move, by key or by drag, that changes nothing in the porch (a step along an edge handle's own edge) sends no command and makes no undo step.
12. **Messages are plain sentences**, in `editor/elements/porch/porch-tool-messages.ts` (table below). "Porch placed" and "Steps added" are transient announcements, so they win over "Selected Porch 1" until the next pointer move. A refusal is a notice and stands until the next press or key the tool handles.

## Owner rulings

The owner ruled on 2026-12-18. ADR-0287 and ADR-0289 record the rulings, and the porch-views spec carries the edits.

1. **Handles are built in this plan** as a hook any element kind can use (decisions 9 to 11, cycles 14 to 17). #1552 gives the roof the same handles by filling one field. This settles the condition of spec decision 5.
2. **The starting flight faces away from the house** (decision 5), as #1515 says, and not toward the spec's longest open edge. Spec decision 4 and section 9.2 now say so.
3. **A rectangle that overlaps a room is refused** with "A porch cannot stand inside the house" when it overlaps a room's outer outline by more than a strip 1 mm deep (cycles 4 and 7).
4. **The chip goes in the Draw section, after Roof** (cycle 5).
5. **"Add steps" arms a second porch tool with no chip**, registered through `ElementEditor.secondaryTools` (decision 7, cycles 11 and 12). #1512 may replace the field when it specifies the tool contract.

## Contract

```ts
// core/registries/porch-presets.ts (exported from core/index.ts)
export interface PorchPreset extends RegistryEntry {
  readonly deckDrop: number
  readonly supports?: PorchSupports
  readonly railing?: PorchRailing
  readonly roof?: { readonly form: RoofForm; readonly pitch: number; readonly overhang: number }
}
export const PORCH_PRESET_REGISTRY_VERSION = 1
export const builtinPorchPresets: Registry<PorchPreset>
/** The preset of the period, or the `unknown` preset for a period with none. */
export function porchPresetFor(period: PeriodId): PorchPreset

// core/porch/new-porch-steps.ts (widened)
export interface NewFlightPlace {
  readonly edgeId: string
  /** Distance of the flight's center from the edge's start, along the outline wound counterclockwise. */
  readonly position: number
}
/** As today with no `at`. With `at`, the flight is centered there and moved to fit its edge. */
export function withNewPorchSteps(porch: Porch, at?: NewFlightPlace): PorchSteps[] | undefined

// core/porch/starting-porch.ts (exported from core/index.ts)
export interface StartingPorchOptions {
  readonly id: string
  /** The corners of a convex outline, in either winding. The tool passes four. */
  readonly corners: readonly Point[]
  readonly walls: Floor['walls']
  readonly period: PeriodId
}
/** The porch the tool adds: edges marked, preset values, roof edge kinds, one flight. Throws on a loop with no area. */
export function startingPorch(options: StartingPorchOptions): Porch

// core/porch/porch-placement.ts (exported from core/index.ts)
export type PorchPlacementRefusal = 'no-floor' | 'no-porch-fits' | 'inside-the-house'
export type PorchPlacement = { readonly porch: Porch } | { readonly refusal: PorchPlacementRefusal }
export function porchPlacement(
  project: Project,
  floorId: string,
  corners: readonly Point[],
): PorchPlacement

// core/porch/open-edge-at.ts (exported from core/index.ts)
/** The open edge of the porch within `toleranceMm` of the point, and the point's place along it; the nearest on a tie. */
export function openEdgeAt(
  porch: Porch,
  point: Point,
  toleranceMm: number,
): NewFlightPlace | undefined
/** The open edges of the porch that hold room for one more flight, as segments. */
export function freeOpenEdgeSegments(porch: Porch): [Point, Point][]

// core/porch/porch-handles.ts (exported from core/index.ts)
export interface PorchHandle {
  readonly kind: 'corner' | 'edge'
  /** The edge the handle belongs to; a corner handle sits at the start of its edge. */
  readonly edgeId: string
  readonly point: Point
}
/** Four corner and four edge handles for a rectangle; none for any other outline. */
export function porchHandles(porch: Porch): PorchHandle[]
/** The outline with the handle moved to the point, still a rectangle; undefined if it would flip or collapse. Edge kinds are not marked again. */
export function porchResized(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  point: Point,
): PorchEdge[] | undefined

// editor/plan/outline-corners.ts (moved from editor/elements/roof/roof-corners.ts, renamed)
export interface OutlineCorner {
  readonly point: Point
  readonly along?: Point
}
export function rectangleFromCorners(first: OutlineCorner, second: OutlineCorner): RoofRectangle
export interface OutlineCorners {
  /* first, candidate, setCandidate, show, drop, and more */
}

// editor/plan/use-outline-corners.ts (moved out of use-roof-tool.ts)
export function useOuterOutlines(floorId: string | null): readonly (readonly Point[])[]
export function useCornerSnap(floorId: string | null): (raw: Point) => OutlineCorner
export function useOutlineCorners(floorId: string | null, shape?: string): OutlineCorners

// editor/plan/use-corner-tool-keys.ts (moved from use-roof-tool-keys.ts, renamed)
export interface CornerToolActions {
  /* armed, floorId, snap, setCorner, outlineTo, clearedSentence */
}
export function useCornerToolKeys(corners: OutlineCorners, actions: CornerToolActions): void

// editor/tools/tool-feedback-context.ts (one new field)
export interface ToolFeedback {
  // ...as today
  /** Segments the tool marks on the plan, in plan millimeters. */
  readonly marks?: readonly (readonly [Point, Point])[]
}

// editor/elements/element-editor.ts (two new optional fields)
export interface ElementEditor<Node extends ElementSceneNode = ElementSceneNode> {
  // ...as today
  /** Tools of the kind that a control other than a chip arms. */
  readonly secondaryTools?: readonly ToolEntry[]
  /** The handles a selected element of the kind shows. */
  readonly handles?: ElementHandles
}

// editor/elements/element-handles.ts (new)
export interface ElementHandle {
  readonly id: string
  readonly point: Point
  /** The proxy's name, for example "Northeast corner". */
  readonly label: string
}
export interface HandleGesture {
  /** The project as it stood when the gesture began. */
  readonly project: Project
  readonly ref: ElementRef
  readonly handleId: string
}
export interface ElementHandles {
  readonly handlesOf: (project: Project, ref: ElementRef) => readonly ElementHandle[]
  /** The command that puts the handle at the point, built from the element at the gesture's start; undefined to send nothing. */
  readonly moveHandle: (gesture: HandleGesture, point: Point) => Command | undefined
  /** What is said after a key moved a handle, for example "Porch 6.00 m by 2.50 m". */
  readonly sizeSentence?: (project: Project, ref: ElementRef) => string | undefined
}

// editor/plan/use-element-handles.ts (new)
export interface ElementHandleEditing {
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerCancel: () => void
  /** The handles to paint, in plan millimeters. */
  readonly points: readonly Point[]
}
export function useElementHandles(deps: ElementHandleDeps): ElementHandleEditing

// editor/plan/element-handle-proxies.tsx (new)
export function ElementHandleProxies(props: ElementHandleProxiesProps): ReactElement | null

// editor/elements/porch/porch-tool.ts
export const PORCH_TOOL_ID = 'draw-porch'
export const porchTool: ToolEntry
// editor/elements/porch/porch-steps-tool.ts
export const PLACE_PORCH_STEPS_TOOL_ID = 'place-porch-steps'
export const porchStepsTool: ToolEntry
// editor/elements/porch/use-porch-tool.ts
export function usePorchTool(): ToolPointerHandlers
// editor/elements/porch/use-porch-steps-tool.ts
export function usePorchStepsTool(): ToolPointerHandlers
// editor/elements/porch/porch-handles.ts
export const porchHandleEditing: ElementHandles
```

Text the tests pin:

| Where                                            | Text                                                   |
| ------------------------------------------------ | ------------------------------------------------------ |
| Chip and status-bar label                        | `Porch`                                                |
| A porch placed by a press or by Enter            | `Porch placed`                                         |
| First corner set, free or on a wall face         | `Porch corner set`, `Porch corner set on a wall face`  |
| First corner dropped by Escape                   | `Porch corner cleared`                                 |
| A rectangle the rules refuse (no area, too thin) | `No porch fits that rectangle`                         |
| A rectangle over a room                          | `A porch cannot stand inside the house`                |
| No active floor                                  | `Choose a floor to draw a porch`                       |
| Steps placement armed                            | `Click an open side of the porch to add steps`         |
| A click off every free open edge                 | `Steps go on an open side`                             |
| A flight added while the plan shows              | `Steps added`                                          |
| A handle proxy, for example                      | `Northeast corner of Porch 1`, `South edge of Porch 1` |
| Candidate moved by an arrow key, for example     | `Candidate at 100, 0`                                  |
| Proxy of the first porch                         | `Porch 1`                                              |

"Open side" in the user's text follows the button reason "No open side has room for steps".

## Cycles

| #   | Behavior (one sentence)                                                                                | RED test file                                                                                                              | Implementation files the GREEN may touch                                                                                                                                                                             | Layer  | Public signature the test uses                                  |
| --- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------- |
| 1   | Each period has a porch preset, and an unknown period falls back to the `unknown` one                  | `core/registries/porch-presets.test.ts` (new)                                                                              | `core/registries/porch-presets.ts` (new), `core/index.ts`                                                                                                                                                            | core   | `builtinPorchPresets`, `porchPresetFor(period)`                 |
| 2   | A new flight goes to a given edge and place, centered and moved to fit                                 | `core/porch/new-porch-steps-place.test.ts` (new)                                                                           | `core/porch/new-porch-steps.ts`, `core/index.ts`                                                                                                                                                                     | core   | `withNewPorchSteps(porch, at?)`                                 |
| 3   | A drawn outline becomes the starting porch of its period, with one flight facing away from the house   | `core/porch/starting-porch.test.ts` (new)                                                                                  | `core/porch/starting-porch.ts` (new), `core/index.ts`                                                                                                                                                                | core   | `startingPorch(options)`                                        |
| 4   | Core places a porch on a floor from corners, or names why not                                          | `core/porch/porch-placement.test.ts` (new)                                                                                 | `core/porch/porch-placement.ts` (new), `core/index.ts`                                                                                                                                                               | core   | `porchPlacement(project, floorId, corners)`                     |
| 5   | The Porch entry exists and its chip is available in the Draw section                                   | `editor/tools/porch-tool-chip.test.tsx` (new), retrofits                                                                   | `editor/elements/porch/porch-tool.ts` (new), `porch-editor.ts`                                                                                                                                                       | editor | `porchTool`, `PORCH_TOOL_ID`, `BUILTIN_TOOLS`                   |
| 6   | Two presses draw a porch against a wall, selected, in one undo step                                    | `editor/elements/porch/porch-tool-pointer.test.tsx` (new)                                                                  | `editor/elements/porch/use-porch-tool.ts` (new), `porch-tool-messages.ts` (new), `porch-tool.ts`; the moved `editor/plan/outline-corners.ts`, `use-outline-corners.ts`; `editor/elements/roof/*` imports only        | editor | `usePorchTool()` through the mounted plan                       |
| 7   | A rectangle core refuses shows its reason, and nothing is added                                        | `editor/elements/porch/porch-tool-refusal.test.tsx` (new)                                                                  | `editor/elements/porch/use-porch-tool.ts`, `porch-tool-messages.ts`                                                                                                                                                  | editor | the mounted plan, `planNotice()`                                |
| 8   | The same porch is drawn from the keyboard (keyboard accessibility)                                     | `editor/elements/porch/porch-tool-keyboard.test.tsx` (new)                                                                 | `editor/elements/porch/use-porch-tool.ts`; the moved `editor/plan/use-corner-tool-keys.ts`; `editor/elements/roof/*` imports only                                                                                    | editor | arrows, Enter, Escape on the mounted plan                       |
| 9   | Corners and a placed porch are announced, and the porch has its proxy                                  | `editor/elements/porch/porch-tool-announce.test.tsx` (new)                                                                 | `editor/elements/porch/use-porch-tool.ts`, `porch-tool-messages.ts`                                                                                                                                                  | editor | `liveRegionText()`, the overlay listbox                         |
| 10  | Core finds the open edge under a point and lists the free open edges                                   | `core/porch/open-edge-at.test.ts` (new)                                                                                    | `core/porch/open-edge-at.ts` (new), `core/index.ts`                                                                                                                                                                  | core   | `openEdgeAt(porch, point, toleranceMm)`, `freeOpenEdgeSegments` |
| 11  | "Add steps" pressed with the pointer arms one placement; from the keyboard it still adds at once       | `editor/elements/porch/porch-steps-arming.test.tsx` (new), retrofits                                                       | `editor/elements/element-editor.ts`, `editor/tools/builtin-tools.ts`, `editor/elements/porch/porch-steps-tool.ts` (new), `porch-editor.ts`, `porch-steps-list.tsx`, `porch-steps-props.ts`, `porch-tool-messages.ts` | editor | `porchStepsTool`, `ElementEditor.secondaryTools`                |
| 12  | A click on an open edge adds a flight there in one undo step and returns to Select                     | `editor/elements/porch/porch-steps-placement.test.tsx` (new)                                                               | `editor/elements/porch/use-porch-steps-tool.ts` (new), `porch-steps-tool.ts`, `porch-tool-messages.ts`                                                                                                               | editor | `usePorchStepsTool()` through the mounted plan                  |
| 13  | While the placement is armed, the plan marks the free open edges (story)                               | `editor/plan/tool-feedback-layer-marks.test.tsx` (new), `editor/plan/tool-feedback-layer.stories.tsx` (story added in RED) | `editor/tools/tool-feedback-context.ts`, `editor/plan/tool-feedback-layer.tsx`, `editor/elements/porch/use-porch-steps-tool.ts`                                                                                      | editor | `ToolFeedback.marks`, `data-testid="plan-tool-mark"`            |
| 14  | Core gives a rectangle porch its handles and resizes it by one, keeping a rectangle                    | `core/porch/porch-handles.test.ts` (new)                                                                                   | `core/porch/porch-handles.ts` (new), `core/index.ts`                                                                                                                                                                 | core   | `porchHandles(porch)`, `porchResized(porch, handle, point)`     |
| 15  | A selected element's handles are drawn, and a drag of one sends its editor's command ahead of the move | `editor/plan/element-handles.test.tsx` (new)                                                                               | `editor/elements/element-handles.ts` (new), `element-editor.ts`, `editor/plan/use-element-handles.ts` (new), `compose-pointer-handlers.ts`, `plan-view.tsx`, `draw-plan.ts`                                          | editor | `ElementHandles`, `useElementHandles`                           |
| 16  | A drag of a porch handle resizes the porch, marks its edges again, fits its steps, in one undo step    | `editor/elements/porch/porch-handles.test.tsx` (new)                                                                       | `editor/elements/porch/porch-handles.ts` (new), `porch-editor.ts`                                                                                                                                                    | editor | `porchHandleEditing`, the mounted plan                          |
| 17  | A focused handle proxy moves its handle with the arrow keys (keyboard accessibility, story)            | `editor/plan/element-handle-proxies.test.tsx` (new), `editor/plan/element-handle-proxies.stories.tsx` (story added in RED) | `editor/plan/element-handle-proxies.tsx` (new), `editor/plan/plan-overlay.tsx`, `editor/plan/use-element-handles.ts`, `editor/elements/porch/porch-handles.ts`                                                       | editor | `ElementHandleProxies`, the overlay buttons                     |
| 18  | The journey `draw-a-porch`                                                                             | `e2e/tests/journeys/draw-a-porch.spec.ts` (new)                                                                            | `e2e/journey-coverage.json`, `e2e/JOURNEYS.md`                                                                                                                                                                       | e2e    | the app                                                         |

Shared test support: in cycle 6 the test author may move `mountRoofTool` and the plan pointer helpers to a neutral `editor/plan/plan-tool-test-support.tsx` (and `plan-tool-plan-test-support.ts`), with the roof support re-exporting or the roof tests importing from there. These are test files, so the move is the test author's. Add `editor/elements/porch/porch-tool-test-support.ts` with `porches()` (the ground floor's porches), `armPorchTool()` (choose the "Porch" radio, then blur it), and the front-wall points of the invented story. It exports no component, so it needs no story. A test that would pass at once is not a RED: the proxy of a placed porch, the removal of feedback on a tool change, and keyboard "Add steps" are assertions inside cycles 9, 6, and 11.

### Cycle 1: each period has a porch preset

- **Tests.** Every id in `builtinPeriods` has a preset, and `porchPresetFor('no-such-period')` returns the `unknown` preset. Victorian and Edwardian: round columns 150 wide, spacing 2400, pier 750 high and 400 wide, railing 750, roof hip at pitch 0.25 with overhang 300. Antebellum: square 250, 3000, no pier (height 0), no railing, hip 0.2 and 300. Interwar: square 300, 3600, pier 900 and 500, no railing, hip 0.33 and 500. Postwar: no supports, railing, or roof. Contemporary and Unknown: square 150, 2400, no pier, no railing, shed 0.2 and 300. Colonial and Early Republic equal Unknown in every value. Every preset has a deck drop of 50. Every column spacing is larger than its column and pier width.
- **Implementer.** A data registry as `core/registries/roof-presets.ts` is, with `createRegistry`. No magic-number rule applies under `registries/`.

### Cycle 2: a new flight goes to a given place

- **Tests**, on the fixtures of `core/porch/porch-steps-test-support.ts`: with `at` naming an open edge 6000 long and position 1500, the new flight is last, 1200 wide, centered at 1500, treads 280. A position 200 from the start moves the flight flush with the start (center 600). On an edge 800 long the flight is 800 wide and centered. A position that overlaps a flight already on the edge slides the new one clear of it, as `flightsSlidApart` does. An `at` naming an attached edge, or an edge the porch does not have, returns `undefined`. With no `at` the result equals today's. Ids are fresh and differ.
- **Implementer.** Keep the no-`at` path as it is; reuse the fitting of `porch-steps-fit.ts` and `porch-steps-slide.ts`. Do not copy them.

### Cycle 3: the starting porch

- **Tests**, with invented walls of an 8000 by 6000 story (front face on y = -100 for a 200 mm wall on y = 0):
  - Corners `(1000,-100) (7000,-100) (7000,-2500) (1000,-2500)` on a Victorian floor give four edges, the one on the face `attached` and three `open`; round columns, the Victorian pier and railing, deck drop 50, roof pitch 0.25 and overhang 300, and roof edge kinds that `edgeKindsForForm` gives for `hip` (the attached edge abuts).
  - Contemporary gives the shed form with its eave on the edge opposite the wall. Postwar gives no supports, railing, or roof, and still one flight.
  - One flight, 1200 wide, centered on the edge opposite the wall. On a porch 2400 along the wall and 6000 deep, the flight is still on the edge opposite the wall (owner ruling 2). With two attached edges (a porch in an inside corner of an L-shaped story), it is on the longer free edge. With nothing attached, it is on the longest edge.
  - Clockwise and counterclockwise corners give the same porch apart from ids. Edge ids are unique. The given id is kept.
  - Corners with no area throw.
- **Implementer.** `withAttachedEdges`, `porchPresetFor`, `edgeKindsForForm`, `withNewPorchSteps(porch, at)` from cycle 2, and `woundStoredPorch` or the existing winding helper. The flight-edge rule lives here and nowhere else.

### Cycle 4: core places a porch, or names why not

- **Tests**, on a project fixture with the story above (reuse `core/commands/testing/` fixtures where one fits):
  - The front-wall rectangle gives `{ porch }` that `acceptedPorch` keeps, with the floor's effective period (a floor override wins over the project period).
  - A floor id the project lacks gives `'no-floor'`.
  - Corners on a line, or a rectangle 0.5 mm deep, give `'no-porch-fits'`.
  - A rectangle that reaches 300 mm into the room, or lies inside it, gives `'inside-the-house'`. One that touches the face from outside, or overlaps by a strip under 1 mm deep, gives a porch.
- **Implementer.** `deriveFloorPlanGeometry` for the outer polygons, `clipConvexPolygon` of each room polygon by the porch's half-planes and `polygonArea` for the overlap, against `JOIN_DISTANCE_MM` times the longest side. `startingPorch` and `acceptedPorch` for the rest. A random id from `crypto.randomUUID()`.

### Cycle 5: the Porch entry and its chip

- **Tests.** The tools panel has a radio named "Porch" in the Draw group after "Roof", available. `BUILTIN_TOOLS.tool('draw-porch')` is `porchEditor.tool`. Retrofits in the same RED: `editor/tools/builtin-tools.test.ts` (porch now has a tool; the expected order ends `draw-roof`, `draw-porch`, `calibrate`), `tests/architecture/tool-readers-know-no-tool-id.test.ts` (ten built-in ids), `editor/tools/tools-panel.test.tsx` (the Draw group's chips).
- **Implementer.** The entry with no pointer handlers yet, set on `porchEditor.tool`.

### Cycle 6: two presses draw a porch against a wall

- **Tests**, with `mountRoofTool` (or the moved support) and the Porch tool armed: a press near `(1000,-100)` and a press near `(7000,-2500)` dispatch one `floor/add-porch`; the porch's attached edge lies on the face; the selection is that porch; one undo removes it. Between the presses the outline follows the pointer and snaps to the face. A press with no active floor adds nothing. Changing the active floor drops a first corner. A pan (Space held) places nothing. The roof tests still pass unchanged.
- **Implementer.** Move the two-corner state, `useOuterOutlines`, `useCornerSnap`, `useDropFirstCornerOnFeedbackShownElsewhere`, and the corner state hook to `editor/plan/outline-corners.ts` and `editor/plan/use-outline-corners.ts` under the names of the contract, and point the roof files at them. Then `usePorchTool` wires `porchPlacement`, `addPorch`, `selection.setSelection([{ kind: PORCH_KIND_ID, id }])`, and the feedback. No roof behavior changes.

### Cycle 7: a refused rectangle shows its reason

- **Tests.** Two presses at one point show "No porch fits that rectangle" and add nothing. A rectangle into the room shows "A porch cannot stand inside the house". The notice stands after a pointer move and goes on the next press. Arming with no active floor and pressing shows "Choose a floor to draw a porch".
- **Implementer.** Map each `PorchPlacementRefusal` to its sentence in `porch-tool-messages.ts`, and show it with `show({ notice })`. The first corner is dropped after a refusal, as the roof does.

### Cycle 8: the same porch from the keyboard

- **Tests.** With the tool armed and the plan focused: the arrows move the candidate 100 mm and say "Candidate at x, y"; Enter sets the first corner; arrows then Enter set the second and place the porch, one undo step, selected. Escape after a first corner drops it, says "Porch corner cleared", and the tool stays armed; Escape at rest returns to Select. An arrow or Enter in a text field does nothing to the tool. Enter on a focused button presses the button, and Enter on a proxy selects the entity; neither sets a corner. An arrow on a focused plain button moves the candidate, as under every other tool. An arrow on a proxy is left as it is (#910). Shift with an arrow moves the candidate as the roof's does.
- **Implementer.** Move the roof's key hook to `editor/plan/use-corner-tool-keys.ts` as `useCornerToolKeys` and point the roof at it, then use it in `usePorchTool`. No porch-specific key code.

### Cycle 9: announcements and the proxy

- **Tests.** A first corner says "Porch corner set", or "Porch corner set on a wall face" when it snapped to one. A placed porch says "Porch placed", which stays over "Selected Porch 1" until the next pointer move. The overlay then has an option "Porch 1" with `aria-selected="true"` (already true, asserted here), and Enter on it keeps it selected.
- **Implementer.** The sentences, shown as transient announcements as the roof does.

### Cycle 10: the open edge under a point

- **Tests.** On the front porch: a point 20 mm outside the edge opposite the wall, within a 50 mm tolerance, gives that edge and the point's distance from its start along the counterclockwise outline; a point on the attached edge gives `undefined`; a point 200 mm away gives `undefined`; a point near a corner gives the nearer edge. `freeOpenEdgeSegments` lists the open edges with room for a flight and leaves out an edge whose flights fill it.
- **Implementer.** Pure geometry over the wound outline, reusing `edgeLength` and the winding helper.

### Cycle 11: "Add steps" arms one placement

- **Tests**, with the porch inspector and plan mounted and one porch selected:
  - A pointer click on "Add steps" dispatches nothing, makes the plan's live region say "Click an open side of the porch to add steps", and arms the tool `place-porch-steps` (the status bar names "Add steps"). No chip for it appears in the tools panel.
  - Enter or Space on the focused button adds a flight at once, as today (asserted, already true).
  - With no room for a flight on any open edge, the button stays unavailable with "No open side has room for steps". An edge that holds a flight still takes another where a free stretch has room.
  - Retrofits: `editor/tools/builtin-tools.test.ts` (the order ends `draw-porch`, `place-porch-steps`, `calibrate`), the tool-id reader test (eleven ids).
- **Implementer.** `secondaryTools` on `ElementEditor`, read by `BUILTIN_TOOLS` right after each editor's `tool`. `porchStepsTool` with no chip. The button tells pointer from keyboard by the click's `detail`, and `porch-steps-props.ts` calls `setTool(PLACE_PORCH_STEPS_TOOL_ID)` for the pointer. Text in `porch-tool-messages.ts`.

### Cycle 12: a click adds a flight there

- **Tests.** With the placement armed, a press 20 mm outside the edge opposite the wall at x = 2000 dispatches one `floor/add-porch-steps` whose flight is centered under the press, then the tool is Select again and the live region says "Steps added"; one undo removes the flight. A press inside the deck or on the attached edge adds nothing, shows "Steps go on an open side", and stays armed. Escape returns to Select and adds nothing. If the selection stops being one porch (undo removed it, or another floor became active), the tool returns to Select.
- **Implementer.** `usePorchStepsTool` reads the one selected porch, uses `openEdgeAt` with the snap tolerance of the corner snap, `withNewPorchSteps(porch, at)`, and `addPorchSteps`, then `setTool(DEFAULT_TOOL)`.

### Cycle 13: the plan marks the free open edges

- **Tests.** `ToolFeedbackLayer` given `marks` draws one line `data-testid="plan-tool-mark"` for each, at the viewport's screen points, and draws none without `marks`. With the placement armed on the front porch, the plan shows three marks, and none after a flight fills an edge and the tool returns to Select. The RED adds a story `Marked segments` to `editor/plan/tool-feedback-layer.stories.tsx`.
- **Implementer.** The `marks` field, its drawing in the layer, and `show({ marks: freeOpenEdgeSegments(porch), announcement })` when the placement arms.

### Cycle 14: core handles of a rectangle porch

- **Tests.** The front porch has eight handles: four corners at the starts of their edges and four edge midpoints. A porch outline that is a trapezoid has none. Moving the edge handle of the edge opposite the wall 600 mm outward gives a rectangle 3000 deep with the same edge ids. Moving a corner moves its two edges and keeps right angles on a porch turned 30 degrees. A move that collapses or flips a side gives `undefined`. Edge kinds come back as they went in.
- **Implementer.** Rectangle detection with `LENGTH_TOLERANCE_MM`, the move in the rectangle's own axes.

### Cycle 15: the handle seam

- **Tests**, with a test-only element editor provided through the element editors context and a test kind (or the porch fixture before cycle 16 exists, if the test author prefers a real kind): when one element with `handles` is selected, the plan paints its handle points (assert through the draw options the plan passes, as `draw-plan.test.ts` does for endpoint handles); a press on a handle and a move dispatch the editor's command for the gesture, built from the project at the press; the selection move does not also run; a press off every handle falls through to the move. No handles with two elements selected, or with a tool other than Select armed.
- **Implementer.** `element-handles.ts`, the `handles` field, `useElementHandles` placed first in `entityPointerDown`, and `elementHandles` points in the draw options painted with `drawEndpointHandle`. No porch name in `editor/plan/`.

### Cycle 16: porch handles resize the porch

- **Tests**, on the mounted plan with the front porch selected: dragging the edge handle opposite the wall 600 mm out makes the porch 3000 deep in one undo step, and the flight stays on that edge. Dragging a side edge onto the face of a side wall of an L-shaped story attaches it and drops a flight on it. Dragging so the rectangle would flip leaves the last good outline. The handle snaps to a wall face within the snap tolerance. The 3D scene node follows (the porch node's outline changes).
- **Implementer.** `porchHandleEditing`: `handlesOf` from `porchHandles` with compass labels, `moveHandle` from `porchResized`, `withAttachedEdges`, and `stepsFittedTo(porchAtGestureStart, outline)` into `setPorchOutlineAndSteps`. Set it on `porchEditor.handles`.

### Cycle 17: handles from the keyboard

- **Tests.** With the porch selected, the overlay has eight buttons named "Northwest corner of Porch 1" through "West edge of Porch 1". ArrowDown on "South edge of Porch 1" moves that edge 100 mm south, Shift+ArrowDown 1000 mm; the keys are claimed, so the porch does not also move. The live region names the new size in the units of the project, for example "Porch 6.00 m by 2.50 m". The eight buttons stand in one application element named "Handles of Porch 1", and each has the description "Arrow keys move it, with Shift by more". A drag of an edge handle along its edge makes no undo step. Escape on a handle returns focus to the porch proxy. The buttons go when the porch is deselected. The RED adds `editor/plan/element-handle-proxies.stories.tsx`.
- **Implementer.** `ElementHandleProxies` rendered by `plan-overlay.tsx` from the handles of the one selected element; each arrow sends `moveHandle` with the handle point moved by the step.

### Cycle 18: the journey

- **Test.** `e2e/tests/journeys/draw-a-porch.spec.ts`, one test titled exactly `draws a porch against a wall, adds steps, and reshapes it with a handle`. It skips WebKit as the roof journeys do. Steps: `gotoEditor`, `drawClosedRoom`, `armTool(page, 'Porch')`, two presses outside the bottom wall of `CLOSED_ROOM`, expect "Porch placed" and the option "Porch 1" selected; undo removes it, redo restores it. Choose Select, select the porch, click "Add steps", click an open side, expect "Steps added". Drag an edge handle and expect one undo to restore the size. Then draw a second porch from the keyboard (arrows and Enter) and expect "Porch 2". Choose Select, Tab from "Porch 2" to its first handle, press an arrow key, and expect the new size sentence in the units of the project.
- **Other files.** Add `{ "id": "draw-a-porch", "title": <the exact title>, "status": "required" }` to `e2e/journey-coverage.json` and a row to `e2e/JOURNEYS.md`.
- **Commit.** `test(e2e): add the journey that draws, steps, and reshapes a porch`. Run `pnpm build` before a local run, and run the whole `e2e/tests` tree.

## Review focus

1. **No copy of the roof input.** The roof imports the moved files, and `pnpm dup` stays at zero (cycles 6 and 8).
2. **One undo step each.** Placing a porch, adding a flight, and one handle drag are each one undo step (cycles 6, 12, 16). Two drags in a row of one porch are two steps, so Escape gives back the state at the press.
3. **Replay.** The porch and the flight are built before the command, so the command carries their ids and values (cycles 4 and 12).
4. **Mixed input.** A pointer press and the keyboard share one first corner; a key in a text field never places or moves anything, and Enter on a button or on a proxy never places anything (cycles 8 and 17).
5. **Leaving the tool.** A tool change, Escape, or a floor change leaves no outline, mark, candidate, notice, or sentence (cycles 6, 8, 12, 13).
6. **No id branch.** No file outside `editor/elements/porch/` names `draw-porch` or `place-porch-steps`, and `editor/plan/` names no porch (cycles 5, 11, 15).
7. **Pointer versus keyboard on "Add steps".** The click's `detail` is the test, and a screen reader's virtual click (detail 0) gets the keyboard path (cycle 11).
8. **The seam stays kind-neutral.** `use-element-handles.ts` and `element-handle-proxies.tsx` work from `ElementHandles` alone, so #1552 adds roof handles by filling the field (cycles 15 and 17).
9. **Open to #1569.** `porchPlacement` and `startingPorch` take any corner list, and `porchHandles` gives none for a shape that is not a rectangle (cycles 3, 4, 14).

## Done when

| Issue #1515, "Done when"                                                                                                            | Proved by                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A rectangle drawn along the front wall becomes a porch whose wall edge is attached, with a hipped roof on columns, in one undo step | Cycles 3, 4, and 6 (a Victorian floor gives hip and round columns), and the journey (cycle 18) |
| The tool works from the keyboard, and the journey passes in CI                                                                      | Cycles 8, 9, and 17, and the journey in the CI e2e job                                         |

Scope items of the issue: the presets registry (cycle 1); the starting porch (cycles 2 and 3); the tool with pointer, keyboard, announcement, and proxy (cycles 5 to 9); steps by a click on an open edge (cycles 10 to 13); corner and edge handles, each drag one undo step (cycles 14 to 17); the journey and its entry (cycle 18).

## Baselines

- The Porch chip joins the Draw group, so the tools panel story baseline and every app screenshot that shows the tool rail change. Refresh the story baselines on CI and the app baselines per platform, and look at each diff before it is committed.
- New stories (marked segments, handle proxies) get first baselines on CI.
- No scene baseline changes: no porch exists in the scene fixtures that the tool changes.

## ADR needs

Both records are written ahead of the code, as `proposed`, with the spec edits:

1. **ADR-0287, the Porch tool.** The tool (two corners, the shared snap, the tool stays armed, refusals and their sentences), the starting flight facing away from the house, "Add steps" as a second tool with no chip, `ToolFeedback.marks`, and `ElementEditor.secondaryTools`. It explains the edits to sections 3.3, 8, 9.2, and decision 4 of `docs/specs/2026-12-11-porch-views.md`.
2. **ADR-0289, handles on the element editor.** `ElementEditor.handles`, the kind-neutral hook ahead of the selection move, one coalescing command per move, and handle proxies in the overlay with arrow-key moves. It explains the edits to section 3.5 and decision 5.

The knowledge curation step at the end of the branch sets both to `current`, adds the files that landed to their `sourceFiles`, and corrects any detail the build changed. Use no other ADR number.

## Open design questions

These do not block the plan. Each has the choice the plan makes.

1. **A handle drag and the inspector.** The inspector shows the outline's measures only as the porch's fields; a drag updates them through the store. No new field.
2. **Handles under other tools.** The plan shows handles only with Select armed. Under the Porch tool a selected porch shows none.
3. **A live dispatch per move versus one on release.** The plan sends one command per move, as section 8 of the spec says, so 3D follows the drag. The other handle edits dispatch on release; #1528 may unify them.
4. **Marks in a refused style.** The marks are drawn in the outline's color. A distinct mark style can come with the refusal-style ghost the chimney plan names.
5. **Where the keyboard candidate starts.** At the plan origin, as for every other tool.

## Records

- ADR-0287 and ADR-0289, brought up to date by the knowledge curation step and committed with the change.
- `ARCHITECTURE.md`: one line that an element editor may carry handles and secondary tools.
- `CHANGELOG.md` is written by the release tooling from the `feat:` commits.

## Gate

Put Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`), then:

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm dup
pnpm rgb:audit
pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` after each GREEN (ADR-0225). The journey runs in the CI e2e job. Read the job log for "flaky" before the branch lands.

## Not in this plan

- L-shaped and wrap-around porches, their input, seams, and handles (#1564, #1569, #1336).
- Handles on a selected roof (#1552); this plan builds the seam it will use.
- Moving handle edits into the select tool machine, and moving the tools onto the new tool contract (#1528, #1512).
- A control for the edge kind or the roof form of a porch (spec section 11.1, item 6).
- Corrections to the preset values against period sources (roofs and porches spec, question 11).
- Breaking the merge of two stair moves in a row into one undo step.
