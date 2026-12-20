# Plan: a new chimney stack snaps to a wall, R turns it square to its room, and the inspector picks its finish (#1654, #1655, #1559)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request.

Branch `feat/chimney-stack-snap-turn-and-finish`, from `main` at e98dea8ab. Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, sections 9.1 (the `chimney` surface) and 12.1 (the Chimney tool), as amended with ADR-0288 in the first commit of this branch. Prior rulings: ADR-0288 (this plan's record: snap, bypass, turn, finish), ADR-0275 (the Chimney tool, decisions 4 and 5 amended by ADR-0288), ADR-0274 (the Roof tool's face snap and snap radius), ADR-0273 (tool feedback and key ownership), ADR-0272 (the tool registry), ADR-0264 (an element kind has an editor entry), ADR-0254 (the stack and its commands), ADR-0271 (the roof Finish section), ADR-0115 and ADR-0155 (keyboard), ADR-0111 (story coverage), ADR-0225 (green proof). Related: #1512 (keyboard router; the bypass check and the R keys move there later), #1528 (tool contract), #1311 (chimney breast).

## Goal

With the Chimney tool armed, the ghost and the placed stack snap flush against the nearest wall face on the active floor, inner or outer, on the pointer's side, and into a corner near a corner. A snapped stack turns with the wall. Held Alt, or Alt+Enter, places at the raw point. A stack that does not snap takes the tool's held rotation, which R and Shift+R step through the directions square to the walls of the room around the stack, and which a "Placement angle (deg)" field in the tool's options sets by typing. R and Shift+R also turn a selected stack under Select, one undo step per run. The chimney inspector gets a Finish section with the color picker, and selecting a stack makes its surface the paint target.

## Facts this plan rests on

Each was read on this branch at e98dea8ab.

- `chimneyPlacement(project, floorId, position: Point)` and `placedChimneyFootprint(position)` (`core/chimney/chimney-placement.ts`, 36 lines) refuse `'no-floor'` and `'occupied'`; occupied is `pointInPolygon(position, chimneyFootprintCorners(existing))`. The stack is built by `createChimney({ position, baseFloorId, id })` with rotation 0. Tests: `core/chimney/chimney-placement.test.ts`, on `chimneyProject` and `chimneyDispatcher` of `core/commands/testing/chimney-fixture.ts`.
- `chimneyFootprintCorners(chimney)` (`core/chimney/chimney-footprint.ts`) turns the corners by `rotatePoint`, positive counterclockwise in plan space (`core/geometry/point.ts`). Width runs along the stack's local x. Defaults: `DEFAULT_CHIMNEY_WIDTH_MM` 610, `DEFAULT_CHIMNEY_DEPTH_MM` 610.
- `wallNetworkFor(walls)` (`core/topology/wall-network-memo.ts`) gives `footprints`, one `WallFootprint` per wall edge, mitered at junctions, with `aPlus`/`bPlus` on the wall's positive side and `aMinus`/`bMinus` on its negative side. `derivePlanRooms(network)` (`core/topology/wall-network.ts`) gives the rooms; a `Room` (`core/topology/rooms.ts`) has `polygon` (center lines), `clearPolygon` (inner faces), and `outerPolygon`. `Floor.walls` holds a floor's walls (`core/model/types.ts`).
- `snapToOutlines(point, outlines, toleranceMm)` (`core/geometry/outline-snap.ts`) is the Roof tool's corner and side snap over closed loops. The chimney snap needs open face segments and a side, so it is a new function and does not reuse this one; the review checks that nothing is copied from it.
- The Roof tool reads `useOptionalSnapPreferences()` (`editor/plan/snap-preferences-context.ts`) and snaps only when `preferences.enabled`, with tolerance `preferences.pixelRadius / viewport.scale` (`editor/elements/roof/use-roof-tool.ts`, `useCornerSnap`). `SNAP_PIXEL_TOLERANCE` is 12 px; the test mount's scale is 0.08, so the radius is 150 mm, and the roof test support exposes `snapRadiusMm()`.
- `useChimneyTool` (`editor/elements/chimney/use-chimney-tool.ts`, 98 lines) holds `placeAt(point)`, the candidate ghost (`useCandidateGhost`), and the pointer handlers; `onPointerMove` calls `moveOutline(placedChimneyFootprint(world))`. `useChimneyToolKeys` (`use-chimney-tool-keys.ts`, 35 lines) handles Enter and the arrows through `useArmedToolKeydown`. Sentences are in `chimney-tool-messages.ts`. The entry (`chimney-tool.ts`) has no `Options`.
- `useHeldAltKey(active)` (`editor/plan/use-held-alt-key.ts`) mirrors `event.altKey` from window keydown and keyup. The wall tools use it for their free-angle bypass (`use-plan-interaction.ts`, `use-wall-editing.ts`). `keyBelongsElsewhere` and `useArmedToolKeydown` (`editor/plan/keyboard-guard.ts`) do not filter Alt.
- R today: `editor/plan/use-furniture-keyboard.ts` binds `r` (either case) only while the tool is `place-furniture`; `bridge/react/walk-session.ts` binds `KeyR` only in 3D walk mode. The editor command registry (`editor/commands/`) and `selection-key-actions.ts` bind no R. One shipping binding conflicts, in the split view: both listeners sit on `window`, so R in walk mode would shut the doors and also turn the stack selected in the plan. Cycle 11 makes the selection stand down there. The 3D-only view mounts no plan, so nothing else answers R in it. The keyboard spec (`docs/specs/2026-07-06-keyboard-and-command-model.md`, section 3) reserves R as the Underlay tool letter and Shift+R as "arm Underlay and open its drawer", neither built, and also reserves "R quarter-turn, Shift+R counter" as the rotation grammar.
- The tool rail renders the armed tool's `Options` (`editor/shell/tool-rail.tsx`). Per-tool shared state lives in a provider mounted in `editor/shell/shell-providers.tsx` (`OpeningToolProvider`, `FurniturePlacementProvider`); `editor/plan/furniture-placement-context.ts` builds its provider with `createElement` in a `.ts` file and resets the furniture rotation on arm and disarm.
- `AngleField({ inputId, rotation, onCommit })` (`editor/plan/angle-field.tsx`) shows degrees in the short form of `formatDegrees` ("0", "90", "22.5"), commits radians on Enter or blur unless the text still reads as the angle shown, commits nothing for text that is no plain decimal and marks it invalid with a hint, follows a new `rotation` unless an edit is pending (`useFollowingText`), and is labeled "Angle (deg)". The chimney inspector needs no key for it. `chimney-inspector.test.tsx` already pins the inspector's angle field.
- `setChimney(id, changes)` (`core/commands/handlers/chimney-commands.ts`) coalesces with an immediately preceding `project/set-chimney` on the same stack with the same keys, so a run of rotation changes is one undo step. Cycle 11 adds an optional third argument, `gesture`, and only changes of one gesture merge. Removal drops the stack's paint entry, and the existing tests pin "restores the stack and its paint entry with one undo".
- Select-tool keys: `handleSelectionKey(event, ctx)` (`editor/plan/selection-key-actions.ts`, 164 lines) nudges with arrows through `translatableElements(ctx.kinds, ...)` and drives the clipboard with Mod+C/X/V. `useSelectionKeyboard` (`use-selection-keyboard.ts`) builds `SelectionKeyContext` and is inert off Select. `useElementEditors()` (`editor/elements/element-editors-context.ts`) gives the editor registry. `ElementEditor` (`editor/elements/element-editor.ts`, 58 lines) has `kind`, `Inspector`, `measure?`, `anchor?`, `moveGhost?`, `tool?`.
- The plan's live region speaks `useToolFeedback()` speech under any tool (`editor/plan/plan-overlay.tsx`, `toolFeedbackSpeech`), and `ToolFeedbackProvider` is mounted shell-wide.
- Paint: `paintTargetForSelection(selectedIds, active, rooms)` (`editor/paint/entity-surface.ts`, 131 lines) has wall, room, and roof branches and returns `{ kind: 'clear' }` for anything else. `CHIMNEY_NODE_PREFIX = 'chimney:'` and `chimneySelectionId(id)` are in `core/scene/chimney-scene-node.ts`. `RoofFinishSection` (`editor/elements/roof/roof-finish-section.tsx`) uses `SectionLabel` "Finish", `ColorPicker { surface, finishId, treatment, recent, dispatch }`, `PatternPicker`, `useActiveSurface`, `useSurfaceSelection`, and `finish-section.css`. `patternFamilyFor('chimney')` is undefined, so `PatternPicker` renders nothing for a stack. The engine already draws a stack with the material of its surface (`engine/scene/chimney-builder.ts`, `chimney-builder.test.ts` "draws every mesh with the masonry material of the stack and carries its surface").
- Test mounts: `mountChimneyTool`, `armChimneyTool`, `stackAround`, `ghostCorners`, `chimneys` (`editor/elements/chimney/chimney-tool-test-support.ts`) over `mountRoofTool` (`editor/elements/roof/roof-tool-test-support.tsx`), whose invented story is four walls 200 mm thick on the center lines of an 8000 by 6000 mm rectangle, counterclockwise from the origin, so each wall's positive side faces the room. The same support exports `turnedRectangleWalls(degrees)`, `lShapedWalls()`, and `cantedBayWalls()`.
- E2E: `e2e/tests/journeys/place-chimney-stack.spec.ts` (empty project through `gotoEditor`), `finish-a-roof.spec.ts` (`openPlantedProject`, proxy focus and Enter, `reloadByScript`). `openPlantedProject` plants `buildChimneyRoofProject()`: one room under a hip roof with a stack, "Chimney 1". `e2e/journey-coverage.json` and `e2e/JOURNEYS.md` list every journey.

## Global constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests, one `feat:` or `fix:` commit that touches no test file, then one `refactor:` commit, or `git commit --allow-empty -m "refactor: mark the <name> cycle blue"` when the review finds nothing. `test(e2e):` and `docs:` commits stand outside the cycle.
- A test that passes at once is not a RED. Assertions on behavior that already works ride inside a cycle whose other tests fail.
- Every GREEN brief ends with `pnpm vitest run core editor app scripts tests/architecture`. That run holds the repository guards: story coverage, the import-cycle test, and the tool-id reader test.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers except -1, 0, 1, 2, 100 (tests, stories, and registries are exempt).
- `core/` imports no React and no Three.js. Every change to the project goes through `session.dispatch(command)`. The held rotation, the selection, and the tool feedback are editor state, not commands.
- No schema change, no migration, and no new command. A turn of a selected stack is `setChimney(id, { rotation }, 'turn')`, where the third argument names the gesture.
- Every new component `.tsx` gets a co-located story in its GREEN commit (ADR-0111). Providers are built with `createElement` in `.ts` files, as `furniture-placement-context.ts` is.
- No new branch on a tool id or a kind id in `editor/plan/` or `editor/tools/`. `place-chimney` and `CHIMNEY_KIND_ID` appear only under `editor/elements/chimney/`, `editor/paint/entity-surface.ts` (which already names roofs and rooms), and tests.
- The bypass is decided in one function, `snapBypassed`, and nowhere else, so #1512 can move it.
- Move shared code, do not copy it. `pnpm dup` runs with a threshold of zero.
- Test buildings are invented. Use the 8000 by 6000 mm story of the test support and round figures.
- US English. No em-dashes. No internal shorthand. No other product names. Cite issues by number only.

## Decisions this plan makes

1. **Faces are segments with an open side.** `wallFaceLines(walls)` gives each long face of each wall edge, start to end, with the wall body on its right and its open side on its left. End caps are not faces.
2. **Ties are settled by geometry, never by the order of the faces.** The stack goes on the nearest face. When two faces lie within 0.001 mm of the same distance, the stack goes on the face whose open side the pointer is farther out on. If that ties too, it goes on the face on its wall's positive side: a pointer exactly on a wall's center line is as near one face as the other, and in the test story the positive side is the inner face. Next comes the face with the smaller rotation (folded into at least zero and less than a half turn). Last comes the face whose nearest point to the pointer lies farther north (+y), and then farther west (-x). This last key splits the collinear pieces of one face at a T junction or a crossing. Lengths compare within 0.001 mm and angles within the angle tolerance. Only a pointer within about 1 um of a junction, where three or more faces tie within the tolerance, can still depend on the order.
3. **The snapped rotation** is the face's direction reduced to [0, π), so a face running either way along the x axis gives 0.
4. **Near a corner** means within the snap radius of a point where two faces meet. The stack sits flush on the face nearer the pointer (decision 2 settles a tie) with its end at the corner. At a right-angled inside corner that puts two sides on the two faces; at an outside corner it puts the end in line with the other face. A corner wins over a side, as in the Roof tool.
5. **Turn stops** are in [0, 2π), ascending, deduplicated within 1e-4 rad (the angle field commits two decimals of a degree, an error of up to 0.005 degrees or about 8.7e-5 rad, so two angles that close are the same stop). The room is the one whose center-line polygon holds the point and whose holes do not. With no room, the stops are the nearest face's direction and its quarter turns; with no walls, 0, π/2, π, 3π/2.
6. **R is counterclockwise.** R goes to the smallest stop greater than the rotation, wrapping; Shift+R to the largest stop less than it, wrapping. A rotation within 1e-4 rad of a stop counts as on it, for the same reason.
7. **The announcement** is `Angle <n> degrees`, `<n>` being the degrees rounded to two decimals with trailing zeros dropped ("Angle 90 degrees", "Angle 33.69 degrees"). While the ghost is snapped to a wall, R changes only the held rotation, so the sentence is `The wall sets the angle here. Held angle <n> degrees`.
8. **The held rotation** lives in a `ChimneyToolProvider` mounted in `shell-providers.tsx` and returns to 0 when the tool is armed again. It stays after a placement, so the next stack starts at the same angle. It is shared by the tool hook and the tool's options field.
9. **The options field** reads "Placement angle (deg)", so it is never confused with the inspector's "Angle (deg)" when a placed stack is selected while the tool stays armed. `AngleField` gains an optional `label` that defaults to "Angle (deg)", and an optional `onTypedAngle` that reports each entry that reads as an angle while the user types. The options field sets the held rotation from it, so the ghost turns before Enter and a press places what the user sees. An empty or invalid entry keeps the last held angle, and the typed text is never rewritten during the edit. Every angle field takes a plain decimal with an optional minus sign, trimmed. On Enter or blur, any other text, an empty field included, stays with `aria-invalid` and the hint "Enter an angle in degrees, such as 45" until the text reads as an angle or the angle changes from outside.
10. **A selected stack turns through the editor registry.** `ElementEditor` gains `turn?(request)`, which returns the command and the sentence for the live region; the Select keys call it only when exactly one element is selected and its editor has it. The tool and the selected stack share one turn rule, `rotationAfterTurn`. A turn that leaves a corner of the stack inside a wall is allowed, as it is with the inspector's angle field. The selection keys stay free of kind ids.
11. **The Finish section** has the label "Finish" and the color picker for `{ kind: 'chimney', chimneyId }`, with no "Applies to" choice, no pattern picker, and no clear button. The color picker marks the stored color: its chip has `aria-pressed="true"` and a ring in the indicator color, the other chips have `"false"`. That holds for every inspector that shows the picker. A pattern has its own colors, so it marks no chip.

## Owner decisions

From ADR-0288, answered on 2026-12-18:

1. Snap place: flush against the face on the pointer's side; near a corner, into the corner.
2. Snap faces: every wall face on the active floor, inner and outer.
3. Bypass: Alt, and Alt+Enter from the keyboard, in one function.
4. Turn: a stack turns with a wall only when it snaps; otherwise it keeps the held rotation, 0 by default. R and Shift+R step through the stops of its room, for the ghost and for a selected stack. A field takes a typed angle.
5. The refusal tests the snapped center.

Defaults ADR-0288 takes for the owner to revisit: the no-room fallback (nearest face, then quarter turns), R while snapped changes the held rotation and the snap still wins, the held rotation resets on arming, and a run of R presses is one undo step. An angle typed in the inspector is not part of that run.

## Contract

```ts
// core/chimney/chimney-pose.ts (new)
export interface ChimneyPose {
  readonly position: Point
  readonly rotation: number // radians
}

// core/chimney/wall-face-lines.ts (new)
export interface WallFaceLine {
  readonly start: Point
  readonly end: Point // the wall body lies to the right of start -> end
  readonly positiveSide: boolean // true for the aPlus-bPlus face of its footprint
}
export function wallFaceLines(walls: readonly Wall[]): readonly WallFaceLine[]

// core/chimney/chimney-wall-snap.ts (new)
export interface ChimneyWallSnapQuery {
  readonly faces: readonly WallFaceLine[]
  readonly toleranceMm: number
}
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined // default stack size

// core/chimney/chimney-placement.ts (changed: a pose replaces the point)
export function chimneyPlacement(
  project: Project,
  floorId: string,
  pose: ChimneyPose,
): ChimneyPlacement // 'occupied' tests pose.position
export function placedChimneyFootprint(pose: ChimneyPose): [Point, Point, Point, Point]

// core/chimney/chimney-turn.ts (new)
export type TurnDirection = 1 | -1
export function chimneyTurnStops(walls: readonly Wall[], point: Point): readonly number[]
export function nextTurnStop(
  rotation: number,
  stops: readonly number[],
  direction: TurnDirection,
): number

// editor/elements/chimney/chimney-snap-bypass.ts (new): the one bypass check
export function snapBypassed(input: { readonly altKey: boolean }): boolean

// editor/elements/chimney/chimney-tool-rotation.ts (new)
export function ChimneyToolProvider(props: { readonly children: ReactNode }): ReactElement
export function useChimneyToolRotation(): {
  readonly rotation: number
  readonly setRotation: (rotation: number) => void
}

// editor/elements/element-editor.ts (changed)
export interface ElementTurnRequest {
  readonly element: ElementRef
  readonly direction: TurnDirection
  readonly project: Readonly<Project>
}
export interface ElementTurn {
  readonly command: Command
  readonly announcement: string // for the live region
}
// ElementEditor<N> gains:
turn?(request: ElementTurnRequest): ElementTurn | undefined

// editor/elements/chimney/chimney-turn-rule.ts (new): the one turn rule
export function rotationAfterTurn(
  walls: readonly Wall[],
  pose: ChimneyPose,
  direction: TurnDirection,
): number

// editor/plan/turn-key.ts (new): how the Chimney tool and the selection read R and Shift+R.
// The furniture tool keeps its own reading in editor/plan/use-furniture-keyboard.ts.
export function turnDirectionOf(event: KeyboardEvent): TurnDirection | null

// core/commands/handlers/chimney-commands.ts (changed): only changes of one gesture merge
export function setChimney(
  chimneyId: string,
  changes: ChimneyChanges,
  gesture?: string,
): Command<SetChimneyParams>

// editor/plan/use-walk-beside-plan.ts (new): whether a walk runs in the 3D pane of the split view
export function useWalkBesidePlan(): () => boolean

// editor/plan/use-end-of-tool-sentence.ts (new): mounted once, in editor/shell/shell-providers.tsx
export function useEndOfToolSentence(): void

// editor/plan/angle-field.tsx (changed)
// AngleFieldProps gains: label?: string  (default "Angle (deg)")

// editor/elements/chimney/chimney-tool-options.tsx (new): the entry's Options
export function ChimneyToolOptions(): ReactElement

// editor/elements/chimney/chimney-finish-section.tsx (new)
export interface ChimneyFinishSectionProps {
  readonly chimney: Chimney
  readonly treatment: SurfaceTreatment | undefined
  readonly dispatch: (command: Command) => void
}
export function ChimneyFinishSection(props: ChimneyFinishSectionProps): ReactElement
```

`core/index.ts` exports the new core names. The test author reads only these signatures and the files named in each cycle.

## Text the tests pin

| Where                              | Text                                                  |
| ---------------------------------- | ----------------------------------------------------- |
| Live region after R or Shift+R     | `Angle 90 degrees` (format of decision 7)             |
| The same, while the ghost snaps    | `The wall sets the angle here. Held angle 90 degrees` |
| Tool options field label           | `Placement angle (deg)`                               |
| Inspector section label            | `Finish`                                              |
| Refusal (unchanged)                | `A chimney already stands there`                      |
| Placement announcement (unchanged) | `Chimney placed`                                      |

## Cycles

| #   | Behavior                                                               | Layer  | Issue        | RED test file                                                                                          | Production files                                                                                                                                                                |
| --- | ---------------------------------------------------------------------- | ------ | ------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Core lists every wall face as a line with its open side                | core   | #1654        | `core/chimney/wall-face-lines.test.ts` (new)                                                           | `core/chimney/wall-face-lines.ts` (new), `core/index.ts`                                                                                                                        |
| 2   | Core sets a stack flush against the nearest face on the pointer's side | core   | #1654        | `core/chimney/chimney-wall-snap.test.ts` (new)                                                         | `core/chimney/chimney-wall-snap.ts` (new), `core/chimney/chimney-pose.ts` (new), `core/index.ts`                                                                                |
| 3   | Core sets a stack into a corner near a corner                          | core   | #1654        | `core/chimney/chimney-wall-snap-corner.test.ts` (new)                                                  | `core/chimney/chimney-wall-snap.ts`                                                                                                                                             |
| 4   | Core places a stack from a pose and refuses at its center              | core   | #1654        | `core/chimney/chimney-placement.test.ts` (retrofit)                                                    | `core/chimney/chimney-placement.ts`, `editor/elements/chimney/use-chimney-tool.ts` (callers only)                                                                               |
| 5   | The press and the ghost snap and turn with the wall                    | editor | #1654, #1655 | `editor/elements/chimney/chimney-tool-snap.test.tsx` (new), retrofits                                  | `use-chimney-tool.ts`, `use-chimney-pose.ts` (new)                                                                                                                              |
| 6   | Alt places and shows the stack at the raw point                        | editor | #1654        | `editor/elements/chimney/chimney-tool-snap-bypass.test.tsx` (new)                                      | `chimney-snap-bypass.ts` (new), `use-chimney-pose.ts`, `use-chimney-tool.ts`                                                                                                    |
| 7   | The keyboard candidate snaps, and Alt+Enter places it raw              | editor | #1654        | `editor/elements/chimney/chimney-tool-keyboard-snap.test.tsx` (new), retrofits                         | `use-chimney-tool-keys.ts`, `use-chimney-tool.ts`                                                                                                                               |
| 8   | Core lists the turn stops of a point and steps through them            | core   | #1655        | `core/chimney/chimney-turn.test.ts` (new)                                                              | `core/chimney/chimney-turn.ts` (new), `core/index.ts`                                                                                                                           |
| 9   | R and Shift+R turn the tool's held rotation and say the angle          | editor | #1655        | `editor/elements/chimney/chimney-tool-turn.test.tsx` (new)                                             | `chimney-tool-rotation.ts` (new), `editor/shell/shell-providers.tsx`, `use-chimney-tool-keys.ts`, `use-chimney-tool.ts`, `use-chimney-pose.ts`, `chimney-tool-messages.ts`      |
| 10  | The tool's options field sets the held rotation by typing              | editor | #1655        | `editor/elements/chimney/chimney-tool-options.test.tsx` (new)                                          | `chimney-tool-options.tsx` (new) and its story, `chimney-tool.ts`, `editor/plan/angle-field.tsx`                                                                                |
| 11  | R and Shift+R turn a selected stack under Select in one undo step      | editor | #1655        | `editor/plan/use-selection-keyboard-turn.test.tsx` (new)                                               | `editor/elements/element-editor.ts`, `chimney-selection-turn.ts` (new), `chimney-editor.ts`, `editor/plan/selection-turn-key.ts` (new), `editor/plan/use-selection-keyboard.ts` |
| 12  | Selecting a stack makes its surface the paint target                   | editor | #1559        | `editor/paint/entity-surface.test.ts` (extend)                                                         | `editor/paint/entity-surface.ts`                                                                                                                                                |
| 13  | The chimney inspector picks the stack's finish                         | editor | #1559        | `editor/elements/chimney/chimney-finish-section.test.tsx` (new), `chimney-inspector.test.tsx` (extend) | `chimney-finish-section.tsx` (new) and its story, `chimney-inspector.tsx`                                                                                                       |
| 14  | Journey: turn a chimney stack square to its room                       | e2e    | #1655        | `e2e/tests/journeys/turn-a-chimney-stack.spec.ts` (new)                                                | `e2e/journey-coverage.json`, `e2e/JOURNEYS.md`                                                                                                                                  |
| 15  | Journey: finish a chimney stack                                        | e2e    | #1559        | `e2e/tests/journeys/finish-a-chimney-stack.spec.ts` (new)                                              | `e2e/journey-coverage.json`, `e2e/JOURNEYS.md`                                                                                                                                  |

Editor paths without a directory are in `editor/elements/chimney/`. Cycles 1 to 4 and 8 have no dependency on the editor, so cycle 8 may run before cycle 5 if the orchestrator wants the core work together. Cycles 12 and 13 are independent of 1 to 11.

Shared test support: the test author extends `editor/elements/chimney/chimney-tool-test-support.ts` with what the cycles need, for example `stackPose()` (the position and rotation of the last stack), `pressAt(point, { altKey })`, `holdAlt()` and `releaseAlt()` (window keydown and keyup with `altKey`), and `pressKey('r' | 'R', { shiftKey })`. Keep it under 300 lines; split by concern if it grows. It exports no component.

Geometry of the test story, for every editor cycle: the south wall's inner face is the line y = 100, its outer face y = -100; the west wall's inner face is x = 100 and its outer face x = -100. The inside corner of the room is (100, 100) and the outside corner (-100, -100). The snap radius is `snapRadiusMm()`, 150 mm. A half stack is 305 mm.

### Cycle 1: core lists every wall face as a line with its open side

- **Tests**, with walls built by the core factories (the test author picks or adds a core test helper for a closed rectangle 8000 by 6000 mm, 200 mm thick, counterclockwise from the origin):
  - The rectangle gives eight lines: four on its inner faces, four on its outer faces. No line is a wall's end cap.
  - The south wall's positive face runs from (100, 100) to (7900, 100), mitered at both ends, with `positiveSide` true; its negative face runs from (8100, -100) to (-100, -100). For every line, a point 10 mm to the left of its midpoint lies outside the wall body and a point 10 mm to the right lies inside it.
  - A single free wall from (0, 0) to (4000, 0) gives two lines, (0, 100) to (4000, 100) with `positiveSide` true and (4000, -100) to (0, -100), one per side, each the wall's length.
  - No walls give no lines.
- **Implementer.** Read `wallNetworkFor(walls).footprints`; each footprint gives its `aPlus`-`bPlus` face and its `bMinus`-`aMinus` face, ordered so the body is on the right. No new geometry beyond that.
- **Commits.** `test: pin every wall face of a floor as a line with its open side`, `feat: list the wall faces of a floor as lines in core`, then `refactor:` or `refactor: mark the wall face lines cycle blue`.

### Cycle 2: core sets a stack flush against the nearest face on the pointer's side

- **Tests**, on the faces of the rectangle of cycle 1 and a tolerance of 150 mm:
  - (4000, 150) gives position (4000, 405) and rotation 0: flush on the inner face of the south wall, inside the room.
  - (4000, -150) gives (4000, -405) and rotation 0: flush on the outer face, outside the house.
  - (4000, 50), inside the wall body and nearer the inner face, gives (4000, 405). (4000, -50) gives (4000, -405). (4000, 0), on the center line, gives (4000, 405): the tie goes to the positive side.
  - (150, 3000) gives (405, 3000) with rotation π/2 (the west inner face); the rotation is in [0, π) for every face.
  - (4000, 400), more than 150 mm from every face, gives undefined.
  - On the faces of the same rectangle turned by 30 degrees about the origin (the test author turns the corners), a point 50 mm inside the south inner face at its middle gives a stack whose rotation is π/6 and whose center is 305 mm from that face along its inward normal. This is #1655's "a stack placed near a wall at an angle takes that wall's angle" in core.
  - A tolerance of 0 gives undefined for every point off a face.
- **Implementer.** `chimney-pose.ts` holds the type. `chimneyPoseAgainstWall` finds the nearest face line within the tolerance (decision 2 for ties), takes the foot of the perpendicular, and puts the center half the default depth out on the face's open side. Rotation per decision 3. Corners are cycle 3, so a point near a corner may give a side result for now.
- **Commits.** `test: pin a stack set flush against the nearest wall face on the pointer's side`, `feat: set a chimney stack flush against the nearest wall face in core`, then `refactor:` or `refactor: mark the wall face snap cycle blue`.

### Cycle 3: core sets a stack into a corner near a corner

- **Tests**, same faces and tolerance:
  - (150, 130), within 150 mm of the inside corner (100, 100) and nearer the south inner face, gives (405, 405) and rotation 0. (130, 150), nearer the west inner face, gives (405, 405) and rotation π/2. Both put two sides on the two faces.
  - (-130, -60), within 150 mm of the outside corner (-100, -100) and nearer the west outer face, gives (-405, 205) and rotation π/2: flush on the west outer face with its south end in line with the south outer face.
  - (-60, -130), nearer the south outer face, gives (205, -405) and rotation 0.
  - A point 200 mm along a face from a corner (outside the radius of the corner) still gives the side result of cycle 2.
  - On faces with a 135-degree inside corner (a canted side, built in core), a point near that corner and nearer one face gives a stack whose rotation runs along that face and one of whose footprint corners lies on the wall corner, within 1e-6 mm.
  - Ties are pinned by `chimney-wall-snap-ambiguous.test.ts`, each in four face orders: equal-distance faces at a rectangle corner, and pointers on the center line of a wall at a junction. At a T junction, (4000, 50) gives (3595, 405) at rotation 0. On a crossing, (3950, 0) gives (3595, 405) at π/2, (4100, 0) gives (4405, 405) at π/2, and (4000, 0) gives (3595, 405) at rotation 0.
- **Implementer.** A corner is an end point shared by two face lines within 1 mm. Decision 4. A corner within the tolerance wins over a side.
- **Commits.** `test: pin a stack set into an inside or an outside wall corner`, `feat: set a chimney stack into a wall corner in core`, then `refactor:` or `refactor: mark the wall corner snap cycle blue`.

### Cycle 4: core places a stack from a pose and refuses at its center

- **Tests**, retrofitting every call in `core/chimney/chimney-placement.test.ts` from a point to `{ position, rotation: 0 }`, then adding:
  - `chimneyPlacement(project, GROUND_FLOOR_ID, { position: (2000, 3000), rotation: π/4 })` gives a stack with that position and rotation π/4, and the other default measures.
  - With a stack at (4000, 405), a pose centered at (4100, 405) is `'occupied'`, and a pose centered at (4700, 405) gives a stack. The refusal reads the pose's center, not any other point.
  - `placedChimneyFootprint({ position, rotation: π/4 })` equals `chimneyFootprintCorners` of the stack built with that pose.
- **Implementer.** Change both signatures to take a `ChimneyPose`; `createChimney` gets the rotation. Update the two calls in `use-chimney-tool.ts` to pass `{ position: point, rotation: 0 }` and change nothing else there. Search `editor/` and `app/` for any other caller.
- **Commits.** `test: pin a chimney placement from a pose that is refused at its center`, `feat: place a chimney stack from a pose in core`, then `refactor:` or `refactor: mark the chimney pose cycle blue`.

### Cycle 5: the press and the ghost snap and turn with the wall

- **Tests**, in `chimney-tool-snap.test.tsx`, Chimney tool armed on the test story:
  - A press at (4000, 150) adds one stack at (4000, 405), rotation 0. A press at (4000, -150) adds one at (4000, -405).
  - A press at (150, 130) adds one at (405, 405).
  - On `turnedRectangleWalls(30)`, a press 50 mm inside the middle of the turned south inner face adds a stack with rotation π/6 (within 1e-6) whose center is 305 mm from the face.
  - A press at (2000, 3000), far from every face, adds a stack centered there with rotation 0, as before.
  - With a stack already at (4000, 405), a press at (4100, 150) is refused with "A chimney already stands there", and a press at (4700, 150) adds a stack at (4700, 405).
  - A pointer move to (4000, 150) shows a ghost equal to `stackAround((4000, 405))`; a move on the turned story shows the turned footprint. A move to (2000, 3000) shows `stackAround((2000, 3000))`.
  - With snapping turned off in the snap preferences (the test author finds the setter through `useOptionalSnapPreferences` or the settings store the shell mounts), a press at (4000, 150) adds a stack at (4000, 150), and the ghost there is unsnapped.
  - On the upper floor with walls only on the ground floor, a press near where a ground wall face lies does not snap: only the active floor's walls count.
- **Retrofits**, in the same RED commit: any existing assertion in `chimney-tool-pointer.test.tsx`, `chimney-tool-ghost.test.tsx`, and `chimney-tool-announce.test.tsx` whose point lies within 150 mm of a face of the story now expects the snapped pose. `ON_SOUTH_WALL` (4000, 0) in the pointer test expects (4000, 405) by decision 2. Keyboard tests are cycle 7's retrofits.
- **Implementer.** `use-chimney-pose.ts` gives a function from a raw point to a `ChimneyPose`: read the active floor's walls, `wallFaceLines`, the snap preferences (`enabled`, `pixelRadius / viewport.scale`), then `chimneyPoseAgainstWall(raw, ...) ?? { position: raw, rotation: 0 }`. Memoize the face lines on the walls. `placeAt` and `onPointerMove` both go through it. Do not touch the keyboard path.
- **Commits.** `test: pin a chimney press and ghost that snap flush to a wall and turn with it`, `feat: snap a new chimney stack to the nearest wall face and turn it with the wall`, then `refactor:` or `refactor: mark the chimney snap cycle blue`.

### Cycle 6: Alt places and shows the stack at the raw point

- **Tests**, in `chimney-tool-snap-bypass.test.tsx`:
  - A press at (4000, 150) with `altKey` adds a stack at (4000, 150), rotation 0.
  - With Alt held (window keydown with `altKey: true`), a move to (4000, 150) shows `stackAround((4000, 150))`. Releasing Alt with no pointer move shows `stackAround((4000, 405))`; holding it again shows the raw ghost again.
  - A press at (2000, 3000) with `altKey` is the same as without.
  - With a stack at (4000, 405), whose footprint runs from y = 100 to y = 710: an Alt press at (4000, 50) adds a stack at (4000, 50), although a press there without Alt snaps to (4000, 405) and is refused. An Alt press at (4000, 150) is refused, because its raw center lies inside the standing stack.
- **Implementer.** `snapBypassed({ altKey })` in `chimney-snap-bypass.ts` is the only place that reads the modifier. The pose function takes the bypass as part of its input; the pointer handlers pass the event; the ghost reads `useHeldAltKey(true)` and re-resolves the last raw point when it changes.
- **Commits.** `test: pin Alt placing and showing a chimney stack at the raw point`, `feat: let Alt place a chimney stack at the raw point`, then `refactor:` or `refactor: mark the chimney snap bypass cycle blue`.

### Cycle 7: the keyboard candidate snaps, and Alt+Enter places it raw

- **Tests**, in `chimney-tool-keyboard-snap.test.tsx`:
  - The candidate starts at the plan origin, the story's corner. With no arrow pressed, the ghost shows the stack the origin snaps to. The test derives the expected pose from `chimneyPoseAgainstWall` over `wallFaceLines` of the story, not from a literal, so cycle 3's corner rule is the only source.
  - Arrows to (1000, 0) (ten presses of ArrowRight at 100 mm) then Enter adds a stack at (1000, 405), rotation 0, and says "Chimney placed".
  - Alt+Enter at the same candidate adds a stack at (1000, 0), rotation 0.
  - Arrows to (2000, 3000) then Enter adds a stack centered there.
  - With a stack at (1000, 405), Enter at candidate (1000, 0) is refused with "A chimney already stands there".
- **Retrofits**, in the same RED commit: every assertion in `chimney-tool-keyboard.test.tsx` and `chimney-tool-announce.test.tsx` whose candidate lies within 150 mm of a face now expects the snapped pose. Recompute with the core functions, as above.
- **Implementer.** Enter calls `placeAt` with the candidate and `snapBypassed(event)`; the candidate ghost goes through the pose function. Alt+Enter must not reach any other Enter handler: check `useArmedToolKeydown` and `isActivationPressAlreadyHandled` and report if one blocks it rather than adding a second listener.
- **Commits.** `test: pin a keyboard candidate that snaps and an Alt+Enter that places it raw`, `feat: snap the chimney keyboard candidate and place it raw with Alt+Enter`, then `refactor:` or `refactor: mark the chimney keyboard snap cycle blue`.

### Cycle 8: core lists the turn stops of a point and steps through them

- **Tests**, in `core/chimney/chimney-turn.test.ts`:
  - In the rectangle of cycle 1, the stops at (4000, 3000) are [0, π/2, π, 3π/2] within 1e-9.
  - In a room with a 45-degree canted side (the test author builds one in core, as `cantedBayWalls` does in the editor), the stops at a point inside it are the eight multiples of π/4.
  - In a room turned by 30 degrees, the stops are π/6, 2π/3, 7π/6, 5π/3, ascending from the smallest.
  - Outside every room, the stops follow the nearest face: a point 500 mm south of the rectangle gives [0, π/2, π, 3π/2]; a point near a lone wall at 30 degrees gives that wall's four.
  - With no walls, [0, π/2, π, 3π/2].
  - A point inside a hole of a room (a closed ring of walls inside a larger one) takes the stops of the inner room, not the outer one.
  - `nextTurnStop(0, quarters, 1)` is π/2; `nextTurnStop(3π/2, quarters, 1)` is 0; `nextTurnStop(0, quarters, -1)` is 3π/2; `nextTurnStop(0.1, quarters, -1)` is 0; `nextTurnStop(π/2 + 1e-9, quarters, 1)` is π; `nextTurnStop(-π/2, quarters, 1)` is 0 (a rotation outside [0, 2π) is reduced first).
- **Implementer.** Decisions 5 and 6. Rooms from `derivePlanRooms(wallNetworkFor(walls))`, containment by `pointInPolygon` on `polygon` and its holes; the nearest face for the fallback from `wallFaceLines`.
- **Commits.** `test: pin the turn stops square to the walls of a room and the step between them`, `feat: list the turn stops of a point on a floor in core`, then `refactor:` or `refactor: mark the chimney turn stops cycle blue`.

### Cycle 9: R and Shift+R turn the tool's held rotation and say the angle

- **Tests**, in `chimney-tool-turn.test.tsx`, Chimney tool armed on the test story, pointer at (2000, 3000):
  - R once shows the ghost turned by π/2 about (2000, 3000) and the live region says "Angle 90 degrees". A press there adds a stack with rotation π/2.
  - R four times returns to 0 and says "Angle 0 degrees". Shift+R from 0 gives 3π/2 and "Angle 270 degrees".
  - On `cantedBayWalls`, with the pointer inside the bay's room, R steps by π/4.
  - R with Meta, Control, or Alt held does nothing. R while focus is in a text field does nothing.
  - With the pointer at (4000, 150), where the ghost snaps, R says "The wall sets the angle here. Held angle 90 degrees" and the ghost keeps the wall's rotation 0; moving to (2000, 3000) shows the ghost at π/2.
  - Choosing Select and then the Chimney tool again resets the held rotation: a press adds a stack with rotation 0.
  - No new live region: the tool speaks through the feedback context.
- **Implementer.** `ChimneyToolProvider` and `useChimneyToolRotation` in `chimney-tool-rotation.ts` (decision 8), mounted in `shell-providers.tsx` beside `OpeningToolProvider`. The pose function falls back to the held rotation. The R handler in `use-chimney-tool-keys.ts` matches `event.key.toLowerCase() === 'r'` with no Meta, Control, or Alt, reads the stops at the ghost's raw point through `chimneyTurnStops`, sets the next one, and shows the announcement (format in `chimney-tool-messages.ts`).
- **Commits.** `test: pin R and Shift+R turning the chimney ghost square to its room`, `feat: turn the chimney ghost square to its room with R and Shift+R`, then `refactor:` or `refactor: mark the chimney ghost turn cycle blue`.

### Cycle 10: the tool's options field sets the held rotation by typing

- **Tests**, in `chimney-tool-options.test.tsx`:
  - With the Chimney tool armed, the tool rail shows a field labeled "Placement angle (deg)" reading "0".
  - Typing 30 and Enter turns the ghost by π/6 and a press then adds a stack with rotation π/6 (within 1e-9). Enter in the field places nothing.
  - After R, the field reads "90".
  - Text that is no plain decimal leaves the rotation as it was, and shows the hint and the invalid mark on Enter or blur.
  - With a placed stack selected while the tool stays armed, the inspector's "Angle (deg)" and the tool's "Placement angle (deg)" are two fields, and typing in the tool's changes no stack.
  - Retrofit: `editor/plan/angle-field.test.tsx`, if it exists, gains a test that a `label` prop replaces the default label; any `builtin-tools.test.ts` assertion that the chimney entry has no `Options` changes.
- **Implementer.** `ChimneyToolOptions` renders `AngleField` with `label="Placement angle (deg)"`, with no key: the field follows the held rotation, so R changes its number and a typed angle keeps the focus. `onTypedAngle` and `onCommit` both set the held rotation. `chimneyTool` gets `Options: ChimneyToolOptions`. Add `chimney-tool-options.stories.tsx` with the provider.
- **Commits.** `test: pin a placement angle field for the chimney tool`, `feat: add a placement angle field to the chimney tool`, then `refactor:` or `refactor: mark the chimney placement angle cycle blue`.

### Cycle 11: R and Shift+R turn a selected stack under Select in one undo step

- **Tests**, in `editor/plan/use-selection-keyboard-turn.test.tsx`, modeled on `use-selection-keyboard-nudge.test.ts` and its support, with the editor registry provided if the support does not already:
  - With one stack at (2000, 3000), rotation 0, inside the test story's room, selected under Select: R dispatches `project/set-chimney` with rotation π/2, and the live region says "Angle 90 degrees". Shift+R then gives 0.
  - R three times then one undo returns the stack to rotation 0: one undo step.
  - With a stack and a wall selected, R does nothing. With a wall alone selected, R does nothing. With nothing selected, R does nothing.
  - Under the Chimney tool, R does not reach the selection keys (the selected stack keeps its rotation; cycle 9 owns R there).
  - R in the inspector's text field turns nothing.
  - The stops come from the stack's base floor walls at its center.
  - Type 33.69 in the inspector, press R, and undo: the stack is back at 33.69. A second undo gives the first angle. A turn of another stack, or another edit between two turns, also ends the run.
  - In the split view with walk mode on, R turns nothing. In the plan-only view it turns the stack, also when the store still holds walk mode.
  - After R, the live region says the angle until the selection or the project changes (a selection, a cleared selection, an undo, a redo, a nudge, a typed angle). Then it reads the selection again. A second R says the second angle.
- **Implementer.** `ElementTurnRequest`, `ElementTurn`, and `turn?` on `ElementEditor`. `chimney-selection-turn.ts` returns `setChimney(id, { rotation }, 'turn')` with the next stop around the stack's center on its base floor, and the sentence for the new angle. `handleSelectionTurnKey` in `selection-turn-key.ts` runs beside `handleSelectionKey` with its own context: `editors` from `useElementEditors()` and `announce(text)` through `useToolFeedback().show`. It calls `preventDefault` only for a press that turns something. No kind id in `editor/plan/`. The end of the sentence is one shared rule for every tool (ADR-0273), and its commit touches no chimney file.
- **Commits.** `test: pin R and Shift+R turning a selected chimney stack in one undo step`, `feat: turn a selected chimney stack square to its room with R and Shift+R`, then `refactor:` or `refactor: mark the selected stack turn cycle blue`.

### Cycle 12: selecting a stack makes its surface the paint target

- **Tests**, extending `editor/paint/entity-surface.test.ts`:
  - `paintTargetForSelection({'chimney:c1'}, null, rooms)` gives `{ kind: 'select', surface: { kind: 'chimney', chimneyId: 'c1' } }`.
  - With that surface already active, it gives the result the roof branch gives for its own surface already active.
  - Two stacks selected, or a stack and a wall, give what two roofs or a roof and a wall give today.
- **Implementer.** A chimney branch on `CHIMNEY_NODE_PREFIX`, shaped like the roof branch. Move shared shape, do not copy it.
- **Commits.** `test: pin a selected chimney stack as the paint target`, `feat: make a selected chimney stack the paint target`, then `refactor:` or `refactor: mark the chimney paint target cycle blue`.

### Cycle 13: the chimney inspector picks the stack's finish

- **Tests**:
  - `chimney-finish-section.test.tsx`: the section has the label "Finish" and the color picker's swatches. Choosing a color dispatches `assignSurfacePaint({ kind: 'chimney', chimneyId }, color, finishId)`; with a treatment given, the swatch of its color has `aria-pressed="true"` and the others have `"false"`. There is no "Applies to" choice and no pattern fieldset.
  - `chimney-inspector.test.tsx` gains: the inspector of a selected stack shows the Finish section after the measure fields, and a finish chosen there is one undo step and is stored under `chimney:<id>`.
- **Implementer.** `ChimneyFinishSection` with `SectionLabel`, `ColorPicker`, and `finish-section.css`; the inspector passes `resolveSurfacePaint(project, surface)` and `dispatch`. Add `chimney-finish-section.stories.tsx`; update `chimney-inspector.stories.tsx` only if it no longer renders.
- **Commits.** `test: pin a Finish section in the chimney inspector`, `feat: choose a chimney stack's finish in the inspector`, then `refactor:` or `refactor: mark the chimney finish cycle blue`.

### Cycle 14: journey, turn a chimney stack square to its room

- **Test.** `e2e/tests/journeys/turn-a-chimney-stack.spec.ts`, one test titled exactly `turns a new chimney stack with R, places it, and turns it back with Shift+R in one undo step`. Skip WebKit with the reason the other plan journeys give. Steps: `gotoEditor` (an empty project, so no wall snaps and the stops are quarter turns), `armTool(page, 'Chimney')`, press R and expect the live region "Angle 90 degrees" and the field "Placement angle (deg)" reading 90. Press an arrow key, then Enter, and expect "Chimney placed" and the inspector's "Angle (deg)" reading 90. Press Escape to return to Select; one Escape leaves a drawing tool and also clears the selection (ADR-0155), so select the stack again with a click on the plan. Press Shift+R twice and expect the inspector to read 270 (90 to 0 to 270). Click Undo, blur it, and expect 90: the run was one undo step.
- **Other files.** Add `{ "id": "turn-a-chimney-stack", "title": <the exact title>, "status": "required" }` to `e2e/journey-coverage.json` and a row to `e2e/JOURNEYS.md`.
- **Notes.** Run `pnpm build` before a local run, on its own port, and run the whole `e2e/tests` tree. Read the CI job log for "flaky".
- **Commit.** `test(e2e): add the journey that turns a chimney stack square to its room`.

### Cycle 15: journey, finish a chimney stack

- **Test.** `e2e/tests/journeys/finish-a-chimney-stack.spec.ts`, one test titled exactly `chooses a chimney stack's finish, keeps it across a reload, and restores it with the stack`. Steps, modeled on `finish-a-roof.spec.ts`: `openPlantedProject`, select "Chimney 1" by its proxy (focus and Enter), Steps in order: choose a swatch and expect it chosen; click Undo and expect it no longer chosen; choose it again; reload with `reloadByScript`, select the stack again, and expect the swatch chosen; press Delete and expect no "Chimney 1"; click Undo, select the stack, and expect the swatch chosen.
- **Other files.** Journey coverage entry and `JOURNEYS.md` row, as in cycle 14.
- **Commit.** `test(e2e): add the journey that finishes a chimney stack`.

## Review focus

1. **One bypass check.** `altKey` is read for the snap only in `chimney-snap-bypass.ts` (cycles 6 and 7).
2. **The pointer's side, never inside the wall.** A pointer in a wall's thickness puts the stack on an open side (cycle 2).
3. **Snap off means off.** The snap preference switch turns the chimney snap off too (cycle 5).
4. **Only the active floor.** Faces of other floors never snap (cycle 5).
5. **The refusal reads the snapped center** for pointer and keyboard (cycles 4, 5, 7).
6. **Mixed input.** The ghost follows the last input, now snapped, and the Alt toggle re-resolves it without a move (cycles 5, 6, 7). A finger or a pen that lifts leaves the ghost at the tap; only a mouse that leaves the plan gives it back to the candidate.
7. **R never fires where it does not belong:** in a text field, with a modifier, under another tool, on a mixed selection, or while a walk runs beside the plan (cycles 9 and 11).
8. **One undo step** for a run of turns, which a typed angle ends (cycle 11), and for a finish (cycle 13).
9. **No kind or tool id** in `editor/plan/` or `editor/tools/` (cycle 11, repeated at the gate).
10. **No copy.** The face snap does not copy `snapToOutlines`; the finish section does not copy the roof's; `pnpm dup` at zero.

## Done when

| Issue, "Done when"                                                                 | Proved by                                                                                                                              |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| #1654: a press near a wall face places the stack against that face                 | Cycles 2, 3, and 5                                                                                                                     |
| #1654: a press with the modifier key held places the stack on the raw point        | Cycle 6                                                                                                                                |
| #1654: the keyboard candidate snaps in the same way                                | Cycle 7                                                                                                                                |
| #1655: a stack placed near a wall at an angle takes that wall's angle              | Cycles 2 and 5 (the story turned 30 degrees)                                                                                           |
| #1655: the inspector's angle field changes the rotation of a placed stack          | The existing `chimney-inspector.test.tsx`, unchanged, and cycle 14                                                                     |
| Owner scope: R and Shift+R for the ghost and a selected stack, and a degrees field | Cycles 8 to 11, and cycle 14                                                                                                           |
| #1559: a finish chosen in the inspector shows on the stack in 3D                   | Cycle 13 (stored under `chimney:<id>`) and the existing `engine/scene/chimney-builder.test.ts` (the mesh takes its surface's material) |
| #1559: it survives save and reload, and one undo removes it                        | Cycle 13 and cycle 15                                                                                                                  |
| #1559: undoing the removal of a stack restores its finish                          | The existing removal tests in `core/commands/handlers/` and cycle 15                                                                   |

## Baselines

- Two new stories (`chimney-tool-options`, `chimney-finish-section`) need first baselines on CI (the finish section has two stories, "Default" and "With A Chosen Color"). The four chimney inspector story baselines change with the Finish section, and the "Active Surface" story of the paint panel changes with the ring around its recent color. Look at each diff before it is committed.
- The tool rail story or app screenshots with the Chimney tool armed change with the options field, if any exist.
- No scene baseline changes.

## ADR needs

ADR-0288 is written and committed with the spec edit in this branch's first `docs:` commit, and it amends ADR-0275 decisions 4 and 5. No other ADR is needed. Recheck the number against `main` when the branch lands.

## Open design questions

1. **R against the Underlay letter.** R is free today apart from walk mode in the split view, where the selection stands down. When #1512 builds the router, the tool's and the selection's own keys should outrank tool letters. ADR-0288 records it.
2. **Alt against held X.** The keyboard spec suspends all snapping with held X; this plan follows the wall tools' Alt. #1512 should settle one modifier.
3. **A ghost that shows the turn stops.** Not in this plan.
4. **A masonry pattern family** so a stack can take brick or stone as a roof takes roofing. Not in this plan; needs an issue.

## Records

- ADR-0288 and the spec edit, with the plan, in the first commit.
- `ARCHITECTURE.md` needs no change.
- `CHANGELOG.md` is written by the release tooling from the `feat:` commits.

## Gate

Put Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`), then:

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm dup
pnpm rgb:audit
pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` after each GREEN (ADR-0225). The journeys run in the CI e2e job. Read the job log for "flaky" before the branch lands.

## Not in this plan

- A chimney breast and any cut in a wall, room, or roof (#1311).
- Moving the bypass check and the R keys onto the keyboard router (#1512) and the tool onto the tool contract (#1528).
- R for furniture or any other kind under Select. `turn` is open to them later.
- A refusal when a move, a turn, or an inspector edit puts one stack on another.
- A ghost in a refused style.
