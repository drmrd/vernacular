# Plan: the Chimney tool, one press places a stack (#1558)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request.

Branch `feat/chimney-tool`, stacked on `feat/roof-tool` (#1551), which is stacked on `feat/tool-registry` (#1513). Rebase onto `main` once both have merged. Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.3 and 8.2 (the stack), 12.1 (tools), and 12.4 (notices). Prior rulings: ADR-0272 (the tool registry), ADR-0273 (a registered tool shows its feedback through one context and owns its keys), ADR-0274 (the Roof tool, the pattern this tool follows), ADR-0254 (a stack has one scene node for each floor it crosses), ADR-0115 (keyboard authoring), ADR-0155 (a focused control owns its keys), ADR-0264 (an element kind has an editor entry), ADR-0111 (story coverage), ADR-0225 (green proof). Related: #691, #1311 (a chimney breast), #1512 and #1528 (the keyboard router and the tool contract), #1515 (the Porch tool).

## Goal

The Chimney chip in the tools panel becomes a tool. With it armed, an outline of the stack follows the pointer, and one press places a stack of the default size on the active floor, in one undo step. The same stack can be placed from the keyboard. The plan's live region says "Chimney placed", and the new stack is selected and has its proxy in the accessible overlay. The tool is one registry entry on the chimney editor. It adds no branch to a switch on tool ids and no new shared machinery.

## Facts this plan rests on

Each was read on this branch at c6fddb4a5.

- A stack is a `Chimney` on `Project.chimneys?` (`core/model/types.ts`): `id`, `position` (plan center, mm), `width`, `depth`, `rotation`, `baseFloorId`, `heightAboveRoof`. Absent means none, and removing the last one clears the key.
- `createChimney(options)` (`core/model/factories.ts`) defaults to `DEFAULT_CHIMNEY_WIDTH_MM` 610, `DEFAULT_CHIMNEY_DEPTH_MM` 610, `DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM` 914, rotation 0, and a random id. These are the figures of spec section 8.2.
- `addChimney(chimney)` (`core/commands/handlers/chimney-commands.ts`) builds `project/add-chimney`, one command and one undo step. `assertValidChimney` throws when the base floor is missing, a measure is not finite, width or depth is not positive, or the height is negative. The handler also throws on a duplicate id. Nothing checks where a stack stands.
- `chimneyFootprintCorners(chimney)` (`core/chimney/chimney-footprint.ts`) gives the four corners counterclockwise and reads only position, width, depth, and rotation. `pointInPolygon` is in `core/geometry/polygon.ts`.
- The rest already works for any stored stack: `chimneyExtent` (`core/chimney/chimney-extent.ts`) tops the stack at the highest roof sample over its footprint, or the highest ceiling with no roof over it, plus `heightAboveRoof`. `deriveChimneyNodes` (`core/scene/chimney-scene-node.ts`) gives one node for the base floor and each floor above it below the top. `chimneyPlanPrimitives` draws a polygon in layer `atWalls`, so "Roof lines" does not hide it. `chimneyEdit` removes and moves it. Its label is "Chimney N" (`core/scene/chimney-label.ts`). Tests: `core/chimney/chimney-extent.test.ts`, `core/scene/chimney-scene-nodes.test.ts`, `core/scene/chimney-roof-height.test.ts`.
- Overlay proxies are generic per element kind (`editor/plan/use-overlay-entities.ts`). A stack gets a `role="option"` proxy named "Chimney 1" on each floor it has a node on, and the edit layer never hides it (`editor/plan/edit-layer-scope.ts`). The selection text is "Selected Chimney 1" (`editor/plan/overlay-announce.ts`).
- The chip is unavailable because `TOOL_PLACEHOLDERS` in `editor/tools/tool-sections.ts` holds `{ section: 'period', order: 1, label: 'Chimney', icon: Buildings }`, and `editor/tools/tools-panel.tsx` renders a placeholder as an unavailable chip. The Period group today is Fireplace (0, planned), Chimney (1, planned), Stairs (2, `place-stair`).
- `chimneyEditor` (`editor/elements/chimney/chimney-editor.ts`) has an inspector and no tool, and `editor/tools/builtin-tools.test.ts` asserts that. `chimneyEditor` comes before `roofEditor` in the editor list, so a chimney tool lands between `place-stair` and `draw-roof` in `BUILTIN_TOOLS`.
- The Roof tool built the shared parts, and this plan reuses them as they stand:
  - `ToolEntry` and `ToolPointerHandlers`, with `onPointerLeave` (`editor/tools/tool-entry.ts`), and `BUILTIN_TOOLS` (`editor/tools/builtin-tools.ts`).
  - `useToolFeedback()` (`editor/tools/tool-feedback-context.ts`, `tool-feedback-provider.tsx`): `show()` replaces the feedback, raises `attempt`, and speaks; `moveOutline()` moves the outline and speaks nothing; `transient` marks an announcement the tool retires on the next pointer move; a change of tool empties the feedback.
  - `ToolFeedbackLayer` (`editor/plan/tool-feedback-layer.tsx`) draws the outline as a polygon, `data-testid="plan-tool-outline"`, and the candidate as `CandidateDot`, `data-testid="plan-authoring-candidate"`.
  - `useArmedToolKeydown`, `isTextEntry`, `buttonOwnsEnter`, `claimKeystroke` (`editor/plan/keyboard-guard.ts`), `isActivationPressAlreadyHandled` (`editor/plan/activation-keys.ts`), and `nudgeCandidate` with `CANDIDATE_STEP_MM` 100 (`editor/plan/keyboard-candidate.ts`).
  - `useEscapeToSelect` (`editor/plan/use-escape-to-select.ts`) leaves any tool but Select when Escape is not claimed.
  - The registered tool runs last in the pointer chain and is skipped when a pan claims the event (`editor/plan/compose-pointer-handlers.ts`).
- The pattern to copy is `editor/elements/roof/`: `roof-tool.ts` (the entry), `use-roof-tool.ts` (pointer hook: `eventToWorld`, `PRIMARY_BUTTON`, dispatch, `selection.setSelection`, a transient announcement), `editor/plan/use-corner-tool-keys.ts` (one key listener with the guards, shared with the Porch tool), `roof-tool-messages.ts` (sentences).
- Two helpers the chimney tool needs were private to the roof folder: `keyBelongsElsewhere` (now in `editor/plan/keyboard-guard.ts`) and `candidateSentence` (now in `editor/plan/keyboard-candidate.ts`).
- Furniture and stairs place on one press at the raw `eventToWorld` point, with no snap, stay armed, and select the new entity (`editor/plan/use-furniture-placement.ts`, `editor/plan/use-stair-placement.ts`). `stairPlacementCommand` (`editor/plan/place-stair.ts`) is a pure builder that returns null when it cannot place. Neither refuses an overlap.
- Roof tool test support is general enough to reuse: `mountRoofTool` (`editor/elements/roof/roof-tool-test-support.tsx`) mounts the tool rail and the plan over an invented story 8000 by 6000 mm, with options `upperFloor`, `activeFloorId`, and `strictMode`, and returns the session, the selection, `dispatched()`, and the plan pointer of `roof-tool-plan-test-support.ts` (`moveTo`, `pressAt`, `tapAt`, `holdSpace`, `changeActiveFloor`, `outlineCorners`, `candidate`). It exports no component, so it needs no story entry.
- `e2e/tests/journeys/support.ts` has `gotoEditor`, `armTool` (clicks the radio and blurs it), and the selectors `planCanvas`, `undoButton`, `addFloorButton`, `floorButton`. `pnpm integration:audit` needs a `test('...')` title equal to each required title in `e2e/journey-coverage.json`.
- ADR-0274 is the highest number on this branch. The next free number is ADR-0275.

## Global constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests, one `feat:` or `fix:` commit that touches no test file, then one `refactor:` commit, or `git commit --allow-empty -m "refactor: mark the <name> cycle blue"` when the review finds nothing. `test(e2e):` and `docs:` commits stand outside the cycle.
- Every GREEN brief ends with `pnpm vitest run editor app scripts tests/architecture` (cycle 1 adds `core`). That run holds the repository guards: story coverage, the import-cycle test, and the tool-id reader test.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers except -1, 0, 1, 2, 100 (tests, stories, and registries are exempt).
- `core/` imports no React and no Three.js. Every change to the project goes through `session.dispatch(command)`. Selection and tool feedback are session state and are not commands.
- No schema change and no migration. `project/add-chimney` is used as it stands.
- Every new component `.tsx` needs a co-located story or an entry with a reason in `scripts/story-coverage/uncovered-components.ts` (ADR-0111). This plan adds no component: the tool has no `Options`, and the ghost is the existing feedback layer.
- No new branch on a tool id in `editor/plan/` or `editor/tools/`. The id `place-chimney` appears only in `editor/elements/chimney/` and in tests. `CREATIVE_AUTHORING_TOOLS`, `routeAuthoringKey`, and `refusingTool` gain no case.
- Move shared code, do not copy it. `pnpm dup` runs with a threshold of zero.
- Test buildings are invented. Use round figures such as a story 8000 by 6000 mm.
- US English. No em-dashes. No internal shorthand. No other product names. Cite issues by number only.

## Decisions this plan makes

1. **The tool.** Id `place-chimney`, label "Chimney", icon `Buildings` (the icon of the planned chip), cursor `crosshair`, chip in the Period section at order 1, default chip. It lives on `chimneyEditor.tool`. The placeholder row leaves `TOOL_PLACEHOLDERS`.
2. **The stack comes from core.** A pure function builds the stack that a point places, or names why not. The hook only wires it, as `useStairPlacement` wires `stairPlacementCommand`. The command carries the built stack, so it replays the same on any machine.
3. **One press places.** A primary-button press places a stack centered on the pressed point. A tap with no pointer move before it places at the tap, not at the ghost.
4. **The ghost is the outline of the tool feedback.** It is the footprint of the stack a press there would place, drawn by `ToolFeedbackLayer`. The canvas drawing code does not change. The ghost stands where the last input points: a pointer move puts it under the pointer, an arrow key puts it on the candidate, and a pointer that leaves the plan returns it to the candidate.
5. **The keyboard uses the candidate of ADR-0273.** The candidate starts at the plan origin, an arrow key moves it 100 mm and speaks "Candidate at x, y", and Enter places a stack there. The hook owns one `useArmedToolKeydown` listener with the shared guards.
6. **The tool handles no Escape.** It has nothing in progress to drop, so Escape is never claimed and `useEscapeToSelect` returns to Select.
7. **Messages are plain sentences.** "Chimney placed" is a transient announcement, so it wins over "Selected Chimney 1" until the next pointer move. A refusal is a notice, and it stands until the next press or key the tool handles.
8. **Two roof helpers become shared.** `keyBelongsElsewhere` moves to `editor/plan/keyboard-guard.ts` and `candidateSentence` moves to `editor/plan/keyboard-candidate.ts`. The roof files import them from there.

## Owner decisions

Each of these is a product fork that the issue and the code do not settle. The plan goes ahead on the default.

1. **Where does the chip go?** **Default: where the planned chip sits, in the Period section between Fireplace and Stairs, labeled "Chimney".** The alternative is the Draw section beside Roof.
2. **Which floor is the base?** **Default: the active floor, as the issue says.** A stack placed on the upper floor starts there and shows on no floor below. The alternative is the lowest floor, whichever floor is active.
3. **What happens to a press inside a stack that already stands?** A double press, or Enter twice, would put one stack exactly on another, and the 3D view would show two coincident bodies. **Default: refuse with "A chimney already stands there" when the point lies inside the footprint of any stack.** Two stacks may still touch or partly overlap, and a move may still put one on another. Refusing now and allowing more later only adds behavior. The alternative is to place it anyway, as furniture and stairs do.
4. **Does the point snap?** **Default: no. The stack is centered on the raw point, as furniture and stairs are.** The alternative is the snap to wall faces that the Roof tool uses, or the snap the move drag uses.
5. **Which way does a new stack face?** **Default: rotation 0, turned later in the inspector's angle field.** The alternatives are to follow the nearest wall, or a key that turns the ghost as R turns furniture.
6. **What happens after a stack is placed?** **Default: the tool stays armed and the new stack is selected, as with stairs and roofs.** The alternative is to return to Select.

## Contract

```ts
// core/chimney/chimney-placement.ts (exported from core/index.ts)
export type ChimneyPlacementRefusal = 'no-floor' | 'occupied'
export type ChimneyPlacement =
  | { readonly chimney: Chimney }
  | { readonly refusal: ChimneyPlacementRefusal }
/** The default stack centered on `position` with `floorId` as its base floor, or why not. */
export function chimneyPlacement(
  project: Project,
  floorId: string,
  position: Point,
): ChimneyPlacement
/** The footprint corners of the stack `chimneyPlacement` builds at `position`. */
export function placedChimneyFootprint(position: Point): [Point, Point, Point, Point]

// editor/elements/chimney/chimney-tool.ts
export const chimneyTool: ToolEntry // id 'place-chimney'

// editor/elements/chimney/use-chimney-tool.ts
export function useChimneyTool(): ToolPointerHandlers

// editor/elements/chimney/chimney-tool-messages.ts
export const CHIMNEY_PLACED_SENTENCE = 'Chimney placed'
export const OCCUPIED_SENTENCE = 'A chimney already stands there'

// editor/plan/keyboard-guard.ts (moved from the roof folder, unchanged)
export function keyBelongsElsewhere(event: KeyboardEvent): boolean

// editor/plan/keyboard-candidate.ts (moved from the roof folder, unchanged)
export function candidateSentence(point: Point): string
```

Text the tests pin:

| Where                                        | Text                             |
| -------------------------------------------- | -------------------------------- |
| Chip and status-bar label                    | `Chimney`                        |
| A stack placed by a press or by Enter        | `Chimney placed`                 |
| A point inside a stack that already stands   | `A chimney already stands there` |
| Candidate moved by an arrow key, for example | `Candidate at 100, 0`            |
| Proxy of the first stack                     | `Chimney 1`                      |

## Cycles

| #   | Behavior                                               | RED test file                                                  | Production files                                                                                                         |
| --- | ------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | Core builds the stack a point places, or names why not | `core/chimney/chimney-placement.test.ts` (new)                 | `core/chimney/chimney-placement.ts` (new), `core/index.ts`                                                               |
| 2   | The Chimney entry, and its chip becomes available      | `editor/tools/chimney-tool-chip.test.tsx` (new), retrofits     | `editor/elements/chimney/chimney-tool.ts` (new), `chimney-editor.ts`, `editor/tools/tool-sections.ts`                    |
| 3   | One press places a stack in one undo step              | `editor/elements/chimney/chimney-tool-pointer.test.tsx` (new)  | `editor/elements/chimney/use-chimney-tool.ts` (new), `chimney-tool-messages.ts` (new), `chimney-tool.ts`                 |
| 4   | A ghost shows where the stack goes                     | `editor/elements/chimney/chimney-tool-ghost.test.tsx` (new)    | `editor/elements/chimney/use-chimney-tool.ts`                                                                            |
| 5   | The same stack from the keyboard                       | `editor/elements/chimney/chimney-tool-keyboard.test.tsx` (new) | `editor/elements/chimney/use-chimney-tool-keys.ts` (new), `use-chimney-tool.ts`, the two moved helpers in `editor/plan/` |
| 6   | A placed stack is announced                            | `editor/elements/chimney/chimney-tool-announce.test.tsx` (new) | `editor/elements/chimney/use-chimney-tool.ts`, `use-chimney-tool-keys.ts`                                                |
| 7   | The journey `place-chimney-stack`                      | `e2e/tests/journeys/place-chimney-stack.spec.ts` (new)         | `e2e/journey-coverage.json`, `e2e/JOURNEYS.md`                                                                           |

Shared test support: the test author adds `editor/elements/chimney/chimney-tool-test-support.ts` in cycle 3 and extends it later. It calls `mountRoofTool` of `editor/elements/roof/roof-tool-test-support.tsx`, which is a mount of the tool rail and the plan and is not tied to the Roof tool, and adds `chimneys()` (the project's stacks), `armChimneyTool()` (choose the "Chimney" radio, then blur it), `leavePlan()` (a pointer leave on the canvas), and `ghostCorners()` (the outline in plan millimeters). It reuses `liveRegionText`, `pressEscape`, and `planNotice` from the roof support. It exports no component, so it needs no story entry. Proxies and the removal of the ghost on a tool change need no new code, so they are assertions inside cycles 3 and 4 and not cycles of their own: a test that passes at once is not a RED.

### Cycle 1: core builds the stack a point places, or names why not

- **Tests**, on `chimneyProject` and `chimneyDispatcher` of `core/commands/testing/chimney-fixture.ts`:
  - `chimneyPlacement(project, GROUND_FLOOR_ID, { x: 2000, y: 3000 })` gives `{ chimney }` with that position, width 610, depth 610, rotation 0, base floor ground, height above roof 914, and an id.
  - Two calls give stacks that are equal apart from their ids, and the ids differ.
  - A floor id the project does not have gives `{ refusal: 'no-floor' }`.
  - A point at the center of an existing stack, and a point 300 mm from it, give `'occupied'`. So does a point inside a stack whose base floor is another floor.
  - A point 610 mm from the center of an existing default stack, where the two footprints touch, gives a stack.
  - With an existing stack turned 45 degrees, a point 400 mm from its center along x is `'occupied'`, and a point at (400, 400) from its center gives a stack: the test is the footprint, not its bounding box.
  - A project with no `chimneys` key gives a stack.
  - `placedChimneyFootprint(position)` equals `chimneyFootprintCorners` of the stack built at that position.
  - `addChimney` with the result is accepted by the dispatcher, and one undo removes the stack and clears the key.
- **Implementer.** `createChimney({ position, baseFloorId: floorId })` after the two checks, the floor first. Occupied is `pointInPolygon(position, chimneyFootprintCorners(existing))` for any stack of the project. No new geometry.
- **Commits.** `test: pin the stack a point places and the two reasons it is refused`, `feat: build the stack a point places in core`, then `refactor:` or `refactor: mark the chimney placement cycle blue`.

### Cycle 2: the Chimney entry, and its chip becomes available

- **Tests.**
  - `chimney-tool-chip.test.tsx`, modeled on `editor/tools/roof-tool-chip.test.tsx`: the Period group's radios read Fireplace, Chimney, Stairs. The Chimney radio is not `aria-disabled` and its title does not say it is planned. Choosing it checks it, sets the plan cursor to `crosshair`, and the status-bar label reads "Chimney" (through `useActiveToolLabel`). The Fireplace radio is still planned. There is exactly one radio named "Chimney".
  - Retrofits, in the same RED commit:
    - `editor/tools/builtin-tools.test.ts`: the id list gains `place-chimney` between `place-stair` and `draw-roof`; the table of entries gains `{ id: 'place-chimney', label: 'Chimney', cursor: 'crosshair', section: 'period', order: 1 }`; the chimney editor's tool is `BUILTIN_TOOLS.tool('place-chimney')`; the chimney kind leaves the list of editors without a tool.
    - `tests/architecture/tool-readers-know-no-tool-id.test.ts`: eight built-in tool ids become nine, in the constant and in the test title.
    - `editor/tools/tools-panel.test.tsx`: the loop over planned chips drops Chimney, and "steps over the disabled planned chips when roving" lands on Chimney after Roof, stepping over Fireplace.
  - Search `editor/tools/`, `editor/shell/`, and `e2e/` for any other test or story that lists or counts the chips before writing.
- **Implementer.** `chimneyTool` in `chimney-tool.ts`, and `tool: chimneyTool` on `chimneyEditor`. Remove the Chimney row from `TOOL_PLACEHOLDERS` and the import it leaves unused. No `usePointerHandlers` yet.
- **Accept.** `grep -rn "place-chimney" editor --include='*.ts' --include='*.tsx'` finds the id only under `editor/elements/chimney/` and in tests.
- **Commits.** `test: pin the Chimney tool chip in the Period group between Fireplace and Stairs`, `feat: make the Chimney chip a tool in the Period group`, then `refactor:` or `refactor: mark the chimney chip cycle blue`.

### Cycle 3: one press places a stack in one undo step

- **Tests**, with the invented story and the Chimney tool armed:
  - A press at (2000, 3000) dispatches one `project/add-chimney` whose stack has that position, width 610, depth 610, rotation 0, the active floor as base floor, and height above roof 914. The session's history grows by one step, and one undo leaves the project with no stacks.
  - The new stack is the selection, by element reference with `CHIMNEY_KIND_ID`, and the overlay has an option named "Chimney 1" with `aria-selected="true"`.
  - The tool is still the Chimney tool. A second press elsewhere adds "Chimney 2".
  - A tap with no pointer move before it places the stack at the tap.
  - With an upper floor and the ground floor active, the placed stack has the option "Chimney 1" on the ground floor and, after the active floor changes, on the upper floor. This is the plan-side proof that it rises through the floors.
  - With the upper floor active, the stack's base floor is the upper floor, and the ground floor has no chimney option.
  - A press inside an existing stack adds nothing, shows "A chimney already stands there" as the notice, and leaves the selection as it was. A press 2000 mm away then adds a stack.
  - A press with a button other than the primary one adds nothing. A press that starts a pan (Space held) adds nothing.
  - A press on a wall under the Chimney tool selects no wall and starts no marquee.
  - With no active floor a press adds nothing and does not throw.
  - Under `<StrictMode>` one press adds one stack.
- **Implementer.** `useChimneyTool` is the entry's `usePointerHandlers`. It reads the session, the active floor, the viewport, the selection, and `useToolFeedback`. `onPointerDown` returns on a button that is not primary or on no floor, calls `chimneyPlacement(session.getProject(), floorId, eventToWorld(event, viewport))`, shows the notice on `'occupied'` and nothing on `'no-floor'`, and otherwise makes one `session.dispatch(addChimney(chimney))` and one `selection.setSelection`. Sentences live in `chimney-tool-messages.ts`.
- **Notes.** The sentence "Chimney placed" is cycle 6's. The height of the stack above the roof is derived by code that already has tests (see "Done when").
- **Commits.** `test: pin a press that places a chimney stack in one undo step`, `feat: place a chimney stack with one press of the Chimney tool`, then `refactor:` or `refactor: mark the chimney press cycle blue`.

### Cycle 4: a ghost shows where the stack goes

- **Tests.**
  - When the tool arms, the plan shows one outline, a square 610 by 610 mm centered on the plan origin, and the candidate marker at the origin.
  - A pointer move to (2000, 3000) moves the outline there, and the live region does not change.
  - The outline at a point equals the footprint of the stack a press at that point places.
  - After a press the outline stays under the pointer, and the next pointer move moves it.
  - When the pointer leaves the plan, the outline returns to the candidate.
  - Changing the active floor keeps the outline. Choosing Select removes the outline and the candidate. Choosing the Chimney tool again shows both at the origin.
  - Under `<StrictMode>` there is one outline.
  - A refused press keeps the outline under the pointer.
- **Implementer.** A mount effect shows `{ candidate, outline: placedChimneyFootprint(candidate) }`. `onPointerMove` calls `moveOutline` with the footprint at the pointer, and `onPointerLeave` with the footprint at the candidate. Every `show` after a press carries the candidate and the outline. No change to `tool-feedback-layer.tsx` or the canvas.
- **Commits.** `test: pin the ghost outline of the Chimney tool`, `feat: show a ghost of the stack under the pointer`, then `refactor:` or `refactor: mark the chimney ghost cycle blue`.

### Cycle 5: the same stack from the keyboard

- **Tests**, with the tool armed from its chip and focus then moved off the chip, as `armTool` does (ADR-0155):
  - An arrow key moves the candidate marker by 100 mm, moves the ghost onto it, and speaks "Candidate at 100, 0".
  - Enter places a stack at the candidate that equals, apart from its id, the stack a press at that point places. It is one undo step, the stack is selected, and the option "Chimney 1" is selected.
  - A pointer move after an arrow key puts the ghost under the pointer and leaves the candidate where it was. The next arrow key puts the ghost back on the candidate.
  - Enter at a candidate inside an existing stack adds nothing and shows "A chimney already stands there". So does a second Enter at the same candidate.
  - Enter on the focused, armed chip places a stack, as it sets a roof corner under the Roof tool.
  - Arrow keys and Enter typed in a text field of the inspector move no candidate and place nothing.
  - Enter on an overlay proxy selects its element and places nothing. Enter on a focused button presses the button and places nothing.
  - Escape returns to Select, is not claimed by the tool, and removes the ghost.
  - With no active floor Enter places nothing.
- **Implementer.** `useChimneyToolKeys` in its own file: one `useArmedToolKeydown(true, ...)` that returns on `keyBelongsElsewhere(event)`, places on Enter with `event.preventDefault()`, and otherwise moves the candidate with `nudgeCandidate`. Enter calls the same placing function as a press. Move `keyBelongsElsewhere` and `candidateSentence` into `editor/plan/` and import them in the roof files; do not copy them. No change to `use-plan-authoring.ts` or `authoring-tool-handlers.ts`.
- **Accept.** Every `editor/elements/roof/*.test.tsx` file passes unchanged.
- **Commits.** `test: pin chimney placement from the keyboard`, `feat: place a chimney stack at the keyboard candidate with Enter`, then `refactor:` or `refactor: mark the chimney keyboard cycle blue`.

### Cycle 6: a placed stack is announced

- **Tests.**
  - After a press, and after Enter, the live region reads "Chimney placed", though the new stack is selected and the selection text would read "Selected Chimney 1".
  - The next pointer move over the plan clears the sentence, and the live region returns to the selection text. The ghost and the candidate remain.
  - Placing a second stack speaks "Chimney placed" again.
  - An arrow key after a placement replaces the sentence with the candidate sentence.
  - A refused press replaces a standing "Chimney placed" with the notice. The notice stands through a pointer move, and the next placed stack replaces it.
- **Implementer.** `show({ ..., announcement: CHIMNEY_PLACED_SENTENCE, transient: true })` after the dispatch, and in `onPointerMove` a `show` without the announcement when `feedback.transient` is set, before `moveOutline`, as `use-roof-tool.ts` does.
- **Commits.** `test: pin the sentence a placed chimney stack speaks`, `feat: announce a placed chimney stack in the plan's live region`, then `refactor:` or `refactor: mark the chimney announcement cycle blue`.

### Cycle 7: the journey

- **Test.** `e2e/tests/journeys/place-chimney-stack.spec.ts`, one test titled exactly `places a chimney stack with a press in one undo step, then places one from the keyboard`. It skips WebKit with the reason the other plan journeys give. Steps: `gotoEditor`, add a floor and return to "Ground", `armTool(page, 'Chimney')`, expect no option "Chimney 1". Click the plan canvas, expect the live region text "Chimney placed" and the option "Chimney 1" with `aria-selected="true"`. Switch to "2nd Floor" and expect the option "Chimney 1" there, then return to "Ground". Click Undo, blur the button, and expect no chimney option. Press an arrow key several times, press Enter, and expect "Chimney placed" and the option "Chimney 1".
- **Other files.** Add `{ "id": "place-chimney-stack", "title": <the exact title>, "status": "required" }` to `e2e/journey-coverage.json` and a row to `e2e/JOURNEYS.md`.
- **Notes.** A clicked floor button or Undo button keeps focus, and Enter on a focused button presses the button, so blur before the keyboard part, as `draw-a-roof.spec.ts` does. Run `pnpm build` before a local run, and run the whole `e2e/tests` tree, not only the journey.
- **Commit.** `test(e2e): add the journey that places a chimney stack`.

## Review focus

Conditions the issue implies but does not spell out, each pinned to the cycle whose tests own it:

1. **A double press.** Two presses or two Enters at one point leave one stack and say why (cycles 1, 3, and 5).
2. **The active floor is the base.** A stack placed on the upper floor does not appear below it (cycle 3).
3. **Mixed input.** The ghost follows the last input, and a key press in a text field, on a button, or on a proxy never places a stack (cycles 4 and 5).
4. **Leaving the tool.** A tool change or Escape leaves no ghost, candidate, notice, or sentence behind (cycles 4 and 5).
5. **One live region.** The tool adds no second live region, and "Chimney placed" is not lost behind "Selected Chimney 1" (cycle 6).
6. **Replay.** The stack is built before the command, so the command carries its id and measures (cycles 1 and 3).
7. **No id branch and no copy.** No file outside `editor/elements/chimney/` names `place-chimney`, and the roof helpers are moved, not copied (cycle 2's accept check and cycle 5, repeated at the gate).
8. **One chip.** The placeholder is gone, so the panel has one "Chimney" radio (cycle 2).

## Done when

| Issue #1558, "Done when"                                                                              | Proved by                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Placing a stack is one undo step, and the stack rises through the floors to its height above the roof | Cycles 1 and 3 (one command, one undo, 914 mm stored, a proxy on each floor crossed), the existing `core/chimney/chimney-extent.test.ts` and `core/scene/chimney-scene-nodes.test.ts`, and the journey (cycle 7) |
| The tool works from the keyboard, and the journey passes in CI                                        | Cycles 5 and 6, and the journey (cycle 7) in the CI e2e job                                                                                                                                                      |

Scope items of the issue: the chip becomes available with a registry entry (cycle 2); a press places a stack on the active floor with the default size and height (cycles 1 and 3); the ghost (cycle 4); keyboard placement (cycle 5); the announcement "Chimney placed" (cycle 6); the proxy (cycle 3, with no new code); the journey with its entry in `e2e/journey-coverage.json` (cycle 7).

## Baselines

- The Chimney chip changes from planned to available, so the tools panel story baseline and every app screenshot that shows the tool rail change. Refresh the story baselines on CI and the app baselines per platform, and look at each diff before it is committed.
- No new story, so no first baseline.
- No scene baseline changes. A project without a stack renders as before.

## ADR needs

1. **ADR-0275 is needed for the Chimney tool's behavior, and it carries the spec edits.** It records one press and a tool that stays armed, the active floor as base floor, the raw point with no snap and rotation 0, the refusal inside a stack that already stands and its sentence, the ghost as the outline of the tool feedback and the rule that it follows the last input, and that the tool handles no Escape. It rules on the six owner decisions. `docs/specs/2026-12-04-roofs-and-porches.md` changes with it: section 12.1 gains the ghost, the base floor, the refusal, and the armed tool, and the sentence that says the tools panel shows an unavailable Chimney chip is brought up to date. It extends ADR-0254, ADR-0273, and ADR-0115 and supersedes none. Recheck the number against `main` when the branch lands.
2. No ADR is needed for shared infrastructure. The registry, the feedback context, and the key guards are used as ADR-0272 and ADR-0273 describe them. Moving two helpers is not a decision.

## Open design questions

These do not block the plan. Each has the choice the plan makes.

1. **A ghost that shows a refusal.** The ghost looks the same over a stack that already stands. The plan gives the reason on the press. A ghost drawn in a refused style needs a new field on the tool feedback and would serve the Porch tool too.
2. **Where the keyboard candidate starts.** The plan starts it at the plan origin, as every other tool does. A change should cover every tool at once.
3. **The ghost before the pointer enters the plan.** It stands on the candidate, so a mouse user sees it at the origin for a moment. Hiding it until the first input is the alternative.
4. **A stack with no roof over it.** The tool places it without comment, and the inspector already shows "A chimney with no roof over it". The plan adds no notice on the plan.
5. **A stack over a wall or a room.** The stack cuts neither (spec section 8.2), and the tool does not look at walls. A chimney breast is #1311.
6. **A notice that stays.** The refusal stands until the next press or key, as the Roof tool's does. Marking it transient is the alternative.

## Records

- ADR-0275, written by the knowledge curation step and committed with the change, with the spec edits.
- `ARCHITECTURE.md` needs no change: the Chimney tool is one more entry on an editor.
- `CHANGELOG.md` is written by the release tooling from the `feat:` commits.

## Gate

Put Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`), then:

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm rgb:audit
pnpm integration:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` after each GREEN (ADR-0225). The journey runs in the CI e2e job. Read the job log for "flaky" before the branch lands.

## Not in this plan

- Fireplaces and the Fireplace chip, which stays planned.
- A chimney breast and any cut in a wall, room, or roof (#1311).
- Handles on a selected stack, a snap on placement, and a key that turns the ghost (owner decisions 4 and 5).
- A refusal when a move or an inspector edit puts one stack on another.
- Moving the built-in tools to the feedback context or to their own key listeners, and moving this tool onto the tool contract (#1528, #1512).
- The Porch tool (#1515).
