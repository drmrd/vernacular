# Plan: Preview porch steps at the pointer while "Add steps" is armed (#1714)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. The cycles are grouped in nine parts.
> The owner gave seven rulings on 21 December 2026 (see "The owner's rulings"). One product question
> remains (see "Decisions for the owner"). It touches cycle 29, the last one, and nothing before it,
> so Parts 1 to 8 run without a ruling. Do not start cycle 29 before the owner has ruled, or before
> the orchestrator has recorded the recommended option as a default for the owner to confirm.

Issue: #1714 (milestone 0.5.0). Written on branch `feat/preview-porch-steps-at-the-pointer`, from
`main` at 9e9540047 (the wrap-around porches merged). Revised at 4328a101b for rulings 6 and 7
(walk mode only): Part 1 (cycles 1 to 5) is built and refactored there, Parts 1 to 4 keep their
text and their cycle numbers, and Parts 5 to 9 are reworked.

Prior rulings: ADR-0287 (the Porch tool and the "Add steps" placement), ADR-0273 (one feedback context for a registered tool), ADR-0283 (the
tool contract and the keyboard router), ADR-0115 (the keyboard candidate), ADR-0155 (the Escape
ladder), ADR-0276 (the steps commands), ADR-0281 (outlines with inside corners), ADR-0170 (the scene
session outlives the 3D pane), ADR-0111 (story coverage), ADR-0225 (the proof of a GREEN).

> **Changed on 2026-12-22:** walk mode now places at the center of the view with the pointer
> captured, and the owner answered the one open question. Where an earlier section says otherwise,
> "Addendum of 2026-12-22" at the end of this plan holds.

## Goal

While "Add steps" is armed, a see-through flight of steps follows the pointer in the plan, and the
3D pane shows the same flight. In walk mode the center of the captured view aims the flight in the 3D pane too. Near an
open side of the selected porch that has room it snaps to that side and shows the whole flight, from
the deck edge down to where its lowest step meets the ground. Away from every open side it floats at
the pointer. A click, in the plan or in the 3D pane in walk mode, sets the flight exactly where the
snapped ghost shows it. A click while the ghost floats adds nothing and says where steps go. With
the orbit camera the 3D pane shows the ghost that the plan pointer or the keyboard moves, and takes
no aim and no placing click. An open side can take several flights: over a side that already holds
one, the ghost moves into the nearest free stretch beside it. The keyboard has an equal path: arm,
move with the arrow keys, Enter. "Add steps" works in the plan view, the split view, and the 3D-only
view. The button no longer adds steps at a place of its own choosing.

The owner's words of 20 December 2026: "Add steps" should add a semi-transparent set of steps to
the cursor that snaps to the nearest open edge within a reasonable range (along with the ground
beneath the porch) and then gets set by clicking, rather than the button placing steps at an
arbitrary location. Several flights on one edge must stay possible.

## The owner's rulings of 21 December 2026

| Decision                    | Ruling                                                                                                                                                                                                                                                     | What this plan does with it                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Keyboard                 | "Arm, move, Enter"                                                                                                                                                                                                                                         | Enter or Space on "Add steps" arms with the ghost at a starting place, the arrow keys move it, Enter adds it (Part 4).                                                                                                |
| 2. Ground beneath the porch | "Also place from 3D"                                                                                                                                                                                                                                       | The 3D pane shows the ghost in every camera mode. In walk mode the user can aim and click there to place the flight, as in the plan (Parts 5 to 8, as ruling 7 narrows it).                                           |
| 3. Reach                    | "Snap radius + flight run"                                                                                                                                                                                                                                 | A snap takes within the snap radius plus the run of the flight, in both views (cycles 5, 10, 15).                                                                                                                     |
| 4. 3D-only view             | "Stay in 3D with semi-transparent, snapping-to-nearby steps floating in front of you until you're close enough to a wall for a snap."                                                                                                                      | "Add steps" arms in the 3D-only view and switches no view. In walk mode the ghost floats at the pointer and snaps in reach. With the orbit camera it starts on the starting place and the keyboard moves it (Part 8). |
| 5. After placing            | "Back to Select"                                                                                                                                                                                                                                           | A placement returns to Select with "Steps added" and keeps the porch selected (cycles 9, 26).                                                                                                                         |
| 6. A click in walk mode     | "IIUC, I believe #1." Option 1 of the question was: while "Add steps" is armed, a click places and does not capture.                                                                                                                                       | Replaced by ruling 8 on 2026-12-22: walk mode places at the center of the view with the pointer captured. See the addendum of 2026-12-22.                                                                             |
| 7. Camera modes             | "Also, this feels like something super awkward to include in Orbit mode. Feel free to push back if I'm being overly sensitive. Otherwise, I'd restrict it to walk mode." Asked again with a mild pushback, the owner chose: "Walk mode only (Recommended)" | Aiming and placing in the 3D pane work only in walk mode. With the orbit camera the 3D pane shows the ghost that the plan pointer or the keyboard moves, and takes no aim and no placing click (cycles 20, 21).       |

Three readings of the rulings, recorded so a reviewer can check them:

- **"A wall" is read as an open porch edge.** Ruling 4 says "close enough to a wall for a snap".
  Steps attach to an open side of a porch, not to a wall, so the snap target is the nearest open
  porch edge with room. Pointing at the house wall behind the porch finds the attached edge, which
  takes no steps, and the ghost keeps floating there.
- **The ghost floats in the plan too.** The words of 20 December put the steps "to the cursor", and
  ruling 4 has them float until a snap. The first version of this plan showed no ghost out of reach
  in the plan. This version floats the ghost at the pointer in both views, so one rule holds
  everywhere (decision 6 under "Decisions this plan makes").
- **Rulings 2 and 4 are read through ruling 7.** "Also place from 3D" holds in walk mode, and
  "floating in front of you" describes walk mode, where the center of the view aims. With the orbit camera
  the 3D pane only shows the ghost. In the 3D-only view with the orbit camera no pointer aims the
  ghost, so it starts snapped at the starting place and the keyboard moves and places it (decision
  12 under "Decisions this plan makes").

## Facts this plan rests on

Each was read on this branch at 9e9540047.

The steps tool and its core:

- The steps tool is `porchStepsTool` (`editor/elements/porch/porch-steps-tool.ts`): id
  `place-porch-steps`, label "Add steps", cursor `crosshair`, `keepsSelection`, no chip, no
  `takesPlanKeys`. Its hook `usePorchStepsTool` (`use-porch-steps-tool.ts`) has `onPointerDown`
  only. On mount and on each change of the porch it shows `PORCH_STEPS_ARMED_SENTENCE` ("Click an
  open side of the porch to add steps") with the marks `freeOpenEdgeSegments(porch)`. A primary
  press runs `openEdgeAt(porch, point, snapRadiusMm)` and `withNewPorchSteps(porch, place)?.at(-1)`,
  dispatches `addPorchSteps(floorId, porchId, flight)` and calls `useFinishStepsPlacement()`, which
  returns to Select with "Steps added" (transient). A press that finds nothing shows the notice
  `PORCH_STEPS_REFUSED_SENTENCE` ("Steps go on an open side") with the marks, and the tool stays
  armed.
- `openEdgeAt(porch, point, toleranceMm)` (`core/porch/open-edge-at.ts`) returns a
  `NewFlightPlace` (`{ edgeId, position }`, position along the outline wound counterclockwise) for
  the nearest open edge within the tolerance, with the three-step tie rule of ADR-0287, and nothing
  when an attached edge is strictly nearer. `freeOpenEdgeSegments(porch)` gives the open edges with
  room.
- `withNewPorchSteps(porch, at?)` (`core/porch/new-porch-steps.ts`) returns the steps list in the
  wound frame with one more flight, last. With `at` it centers the flight there, narrows it to a
  short edge, and moves it into the nearest gap between the flights already on the edge, which is
  how several flights share one edge. Without `at` it is the fallback: the middle of the longest
  open edge with no flight, else the longest open edge with room. New flights are 1200 wide
  (`NEW_PORCH_STEPS_WIDTH_MM`) with treads 280 deep (`NEW_PORCH_STEPS_TREAD_DEPTH_MM`).
- Callers of the fallback (no `at`): `editor/elements/porch/porch-steps-props.ts` (`canAdd` and
  `onAdd`), `porch-handles-inside-corners-test-support.ts`, and ten calls in
  `core/porch/new-porch-steps.test.ts`. `core/porch/starting-porch.ts` passes a place.
- `porchFlights(porch, levels)` (`core/porch/porch-steps.ts`) derives each flight down to the
  grade: `PorchFlight { stepsId, edgeId, riserCount, riserHeight, bottom, treads }`, each
  `PorchTread { corners, top }` with four corners in plan. Heights are above the finished floor of
  the host floor (`porchLevels`: `deckTop = -deckDrop`, `grade = gradeElevation - floor.elevation`).
  A deck at or below the grade has no riser, and a deck one riser high has no tread.
- The plan draws a flight with `porchStepPrimitives(node)` (`core/scene/porch-plan-lines.ts`): one
  polygon per tread, then a shaft and an arrowhead up to the deck. A flight with no tread draws
  nothing. The 3D scene builds a flight with one prism per tread,
  `prismFaces(tread.corners, flight.bottom, tread.top)` (`engine/scene/porch-steps-builder.ts`), in
  the coordinates of its floor group.
- `planToWorld(point, height)` and `worldToPlan(world)` (`core/scene/plan-to-world.ts`) are the one
  axis map: plan x is world X, plan north is world -Z, height is world Y.

The editor's tool plumbing:

- `ToolFeedback` (`editor/tools/tool-feedback-context.ts`) has `outline`, `marks`, `candidate`,
  `notice`, `announcement`, and `transient`. `moveOutline` changes the outline and candidate without
  raising `attempt`. `ToolFeedbackLayer` (`editor/plan/tool-feedback-layer.tsx`) draws them as SVG
  over the plan. `ToolFeedbackProvider` and `ViewportProvider` sit in
  `editor/shell/shell-providers.tsx`, above both panes.
- A tool's hook runs only in the plan: `ToolEntry.usePointerHandlers` is called by
  `editor/plan/active-tool-pointer-host.tsx`, keyed by tool id. With the plan hidden no tool hook is
  mounted.
- Three more things live in the plan and do not run in the 3D-only view: the live region and the
  notice of the tool feedback (`StatusLayer` in `editor/plan/plan-overlay.tsx`), the Escape rung
  that returns to Select (`useEscapeToSelect`, called at `editor/plan/plan-view.tsx` line 315), and
  any drawing of the feedback.
- Two shell layers act on a hidden plan. `HiddenPlanToolDisarmer` returns to Select when a tool
  that keeps the selection is armed and the plan is hidden. `useEndOfToolSentence` empties a
  sentence that stands under Select for as long as the plan is hidden, so "Steps added" would be
  emptied at once in the 3D-only view.
- `useArmPorchTool` gives no `arm` when the plan is hidden, so "Add steps" adds the fallback flight
  at once in the 3D-only view. `porch-steps-view-modes.test.tsx` pins that, and pins that a switch
  to the 3D-only view while armed returns to Select. ADR-0287 (the paragraph "The tool needs the
  plan") and section 9.4 of `docs/specs/2026-12-11-porch-views.md` say the same.
- "Add steps" (`porch-steps-list.tsx`, `AddPorchPartButton`) tells a pointer click from a keyboard
  activation by `event.detail`. A keyboard activation calls `onAdd`, which adds the fallback flight
  at once.
- The Chimney tool on `main` is the pattern for a snapping ghost with keys:
  `editor/elements/chimney/use-chimney-ghost.ts` and `use-chimney-tool-keys.ts`, with
  `usePlanGesture`, `useArmedToolKeydown`, `keyBelongsElsewhere` (`editor/plan/keyboard-guard.ts`),
  and `nudgeCandidate` at 100 mm per arrow key (`editor/plan/keyboard-candidate.ts`).
- The snap radius is `pixelRadius / viewport.scale` (`editor/plan/snap-radius.ts`,
  `useSnapRadiusMm`), 12 screen pixels by default (`SNAP_PIXEL_TOLERANCE`).
- The move ghost of the select tool is drawn in `--color-canvas-ghost`
  (`editor/design-system/tokens.css`): a warm brass at 45 to 50 percent alpha. It is the editor's
  one look for "where this will land".
- View modes are `'plan' | 'split' | 'preview'` (`editor/viewport/view-mode.tsx`); `preview` is the
  3D-only view, where the plan is not mounted. `usePlanShown()` tells the two apart.
- The tool contract of ADR-0283 (a tool as a pure state machine behind one host, one input
  vocabulary in plan millimeters) is not built on `main`. The steps tool stays a hook here.

The 3D pane:

- Picking is `pickScene` and `pickSceneAt` in `engine/scene/pick-scene.ts`. They raycast the scene
  root, keep the hits `isPickable` accepts (no `THREE.Line`, nothing faded by the near-wall fade),
  choose with `decidingHit` (the ground loses a near tie), and return `{ element, surface }`. No hit
  point is returned. `SceneView.pick(request)` (`engine/scene-view/scene-view.ts`) raycasts the
  view's latest root.
- `bridge/react/scene-selection.tsx` turns a canvas click into a selection: listeners on the canvas
  element, NDC from `getBoundingClientRect`, and a click only when press and release are within 6
  pixels (`isClick` in `bridge/react/pointer-click.ts`), so a drag orbits. Selection is allowed by
  `selectionAllowed({ enabled, mode })` and never in walk mode. It is mounted in
  `bridge/react/live-scene-view.tsx` with `pick={framedScene.pick}`.
- No 3D placement and no 3D hover exist today.
- Things that are not part of the built scene live in a group on the persistent scene, never under
  the rebuilt root: `engine/scene/aim-outline.ts` and `selection-outline.ts`, attached by
  `bridge/react/use-walk-aim-outline.ts` and `SceneSelection`. Such a group is not raycast by
  `view.pick`, is not in the scene bounds, and needs `useRequestFrame()` after a change because the
  frame loop runs on demand.
- The editor reaches the 3D pane through bridge stores with a context each (`SelectionStore`,
  `SurfaceSelectionStore`, `PerceivedColorStore`, `SceneSessionStore`), made in
  `shell-providers.tsx`. `editor/shell/scene-pane.tsx` mounts `SceneCanvas` and already hands it a
  themed color (`resolveDraftingBackdrop`).
- Camera modes are orbit and walk. In walk mode a canvas `click` calls `requestPointerLock()`, the
  keys W, A, S, D walk, E and R act on doors, and the arrow keys are free.
- Read at 4328a101b for the revision: the camera mode is `cameraMode: 'orbit' | 'walk'` in the scene
  session store (`bridge/scene-session/scene-session-store.ts`), `'orbit'` by default, and
  `live-scene-view.tsx` reads it as `nav.mode`. The walk session (`startWalk` in
  `bridge/react/walk-camera-controls.tsx`) adds the capturing `click` listener once per session and
  turns the head only while `document.pointerLockElement` is the canvas; its effect avoids
  restarts, so anything a click must know is read at the click. `usePorchOfTool`
  (`editor/elements/porch/use-selected-porch.ts`) returns to Select when the porch is no longer the
  whole selection, so a click-to-select in the 3D pane that picks something else ends the placement
  today. The pane's cursor and its controls hint come from `bridge/react/scene-pane-shell.tsx` and
  `camera-controls-hint.tsx` (the walk lines start with "Drag to look").
- Scene baselines come from the harness `bridge/react/scene-harness-view.tsx` with
  `HARNESS_FIXTURES[scene]`, the porch fixtures of `bridge/react/porch-harness-fixtures.ts`, and
  `e2e/tests/scene-visual-regression.spec.ts`. Glass panes are the one translucent mesh the scene
  has today (`isGlassPane` in `engine/scene/shadow-casters.ts`).

## Global constraints

- The layer rules of `ARCHITECTURE.md`. `core/` imports no React and no Three.js. `engine/` is the
  only Three.js importer and imports only core. `bridge/` joins them. The editor imports core,
  session, and bridge, and reaches core through `core/index.ts`. `editor/plan/`, `editor/tools/`,
  `editor/shell/`, `engine/`, and `bridge/` name no porch outside the porch builders and fixtures
  that exist today.
- Functions of at most 40 lines, files of at most 300, at most three parameters, no magic numbers.
  `pnpm dup` allows no copy.
- Node v22 first on `PATH` for `pnpm`, `vitest`, and Stryker.
- A `feat:` or `fix:` commit touches no test file. Stories, `*-test-support.*` files, and tests
  belong to the RED commit. `test(e2e):` and `docs:` commits stand outside the cycles. A `refactor:`
  commit never edits a test body.
- A RED may hold tests that pass on arrival, next to the failing ones, when the cycle says so. The
  test author lists them in the commit body.
- A RED that changes a pinned behavior retrofits every sibling test that pins the old one, in the
  same commit. Grep for `onAdd`, `'{Enter}'`, and `Steps added` under `editor/elements/porch/`
  first.
- No command is added. One placement is one `floor/add-porch-steps`, one undo step, from either
  view. A ghost move dispatches nothing and opens no transaction.
- Every new component module has a story (ADR-0111). US English. Test buildings are invented.
  North is plan-up unless a test sets a bearing.
- Every existing porch scene baseline and story baseline passes unchanged, except the ones a cycle
  names.
- The worktree name must not contain "scene-".

## How the 3D path works

One core model of the candidate flight serves both views. The plan and the 3D pane are two
drawings of one candidate. The plan pointer and the keyboard are sources of an aim in every view,
and the 3D pointer is one in walk mode only (ruling 7).

```text
plan pointer  -> plan point, snap radius ---------------\
                                                         > FlightAim -> flightCandidate -> ghost
3D pointer, walk mode -> engine aim -> flightAimFromScene/              (plan shapes + 3D prisms)
keyboard candidate -> plan point, snap radius ----------/
```

**The aim.** A `FlightAim` is a plan point, the snap radius there in millimeters, and a lift (how
far above the ground the point floats, 0 in the plan). The plan makes it from the pointer and
`useSnapRadiusMm()`. The keyboard makes it from the candidate point.

**The center ray in 3D.** In walk mode, with the pointer captured, the bridge calls `SceneView.aim`
at the center of the view (NDC 0, 0). The engine's `aimSceneAt` casts the ray at the
scene root with the filter and the tie rule of picking (`isPickable`, `decidingHit`), so a wall the
near-wall fade has hidden and a drawing-aid line are passed through, and the ground loses a near tie. It returns plain
data, a `SceneAim`: the ray's origin and direction, the deciding hit's point and distance when
there is one, and the pixel spread (how many millimeters one screen pixel covers at one millimeter
from the eye, `2 * tan(fov / 2) / viewport height`). No Three.js type leaves the engine.

**From the ray to the aim.** `flightAimFromScene` (core, pure) finds the anchor:

1. The hit point, when the ray hits something. The ground beside the porch, the deck, a placed
   flight, a column, the porch roof, and a house wall all count: the anchor is what the pointer is
   over, which is what the user believes they point at.
2. With no hit (the sky, or past the end of the lawn), the point on the ray at the float distance:
   the distance from the eye to the middle of the selected porch's deck, and at least
   `FLOAT_MIN_DISTANCE_MM` (2000). The ghost then floats at about the size the porch has on screen.
   This is "floating in front of you".
3. An anchor below the ground moves back along the ray to where the ray meets the ground, so the
   ghost never sinks under the lawn.

The aim's plan point is `worldToPlan(anchor)`. Its lift is the anchor's height above the grade. Its
snap radius is 12 pixels times the pixel spread times the distance from the eye to the anchor, so
the snap feels the same on screen near and far, as it does at every zoom of the plan.

**The candidate.** `flightCandidate(porch, aim, context)` runs
`openEdgeAt(porch, aim.point, aim.snapRadiusMm + newFlightRun(porch, context))`, the same call for
both views and for the keyboard.

- A place with room gives a **snapped** candidate: the place and `newFlightPreview` there. It sits
  on its edge and reaches the ground whatever the lift was.
- Otherwise the candidate is **floating**: the flight as it would be built at the nearest free
  stretch of an open side (its width, risers, and treads), turned as it would be there, and moved
  so the middle of its foot is at the aim point. The foot is the outer edge of the lowest tread, or
  the span for a flight with no tread. It keeps the aim's lift. Because the foot is at the pointer,
  the ghost moves by no more than the snap radius when a snap takes.

The plan point of a 3D hit decides the snap, not its height. A hit on the porch roof above an open
side snaps to that side. A hit on the house wall lands on the attached edge and floats.

**The ghost in the plan.** `porchFlightPrimitives` of the candidate's flight plus its span, drawn
by the feedback layer in `--color-canvas-ghost`. A snapped ghost fills at 35 percent. A floating
ghost fills at 12 percent, so the snap is seen the moment it takes.

**The ghost in 3D.** `flightGhostPrisms` (core) gives one prism per tread, the footprint, bottom,
and top that `buildPorchSteps` gives a placed flight, in world heights (floor elevation added, lift
added for a floating flight). A flight with no tread gives one thin plate on the deck face across
its span, from the ground to the deck top, so it still shows where it goes. The engine's
`reconcilePlacementGhost` draws the prisms into a group that lives on the persistent scene:

- unlit, in the ghost color the editor passes in, `transparent`, opacity 0.45 snapped and 0.2
  floating, `depthWrite` off, with the tread edges as lines at full strength so the steps read as
  steps;
- depth-tested, so the house and the porch hide the part of the ghost behind them and the user can
  judge where it stands;
- `castShadow` and `receiveShadow` off, and not enrolled in the near-wall fade;
- never under the scene root, so `pick` and `aim` do not hit it, the scene bounds and the camera
  framing do not see it, and the reconciler does not build or dispose it.

**The channel.** A new bridge store, `ScenePlacementStore`, holds what the editor wants from the 3D
pane while a tool is armed: the ghost to draw and the handlers `onAim` and `onPlace`.
`ScenePlacement`, a component inside the canvas, reconciles the ghost group and requests a frame in
every camera mode, so the ghost the plan pointer or the keyboard moves shows in the 3D pane with the
orbit camera too. It takes pointer input only while the store holds a placement, the camera
mode is walk, and the canvas holds the pointer (`placementTakesPointer`). It then aims through the
center of the view, again after each walk or turn, and a primary press and release places with that
aim.

**The two camera modes.** The walk-only rule is one gate in the bridge. The editor's session and
the store's contract do not know the camera mode.

- _Walk._ A canvas click captures the pointer, as with no placement, and places nothing. With the
  pointer captured the mouse turns the head, W, A, S, and D walk, the ghost follows the center of
  the view, and a click places. Escape frees the pointer and the placement stays armed; the next
  Escape ends it. The pane shows the aim dot, and the first line of the walk controls hint reads
  "Click to place" while captured and "Click to aim" while free.
- _Orbit._ The pane takes no aim and no placing click. Every gesture works as it does today: a drag
  orbits, and a click selects when the selection toggle allows it. A click that selects something
  other than the porch ends the placement, as it does today (`usePorchOfTool`), and the ghost goes.

**One session for the armed tool.** The tool's state must not depend on which panes are mounted. A
`ToolEntry` can give `useSession`, a hook that an `ArmedToolSessionHost` runs in the shell, keyed
by tool id, in every view mode. It returns the plan pointer handlers and the scene handlers. The
plan's pointer host takes the plan handlers from the session, and a shell layer hands the scene
handlers and the ghost to the `ScenePlacementStore`. The steps tool's session holds the last
candidate, so the press, the 3D click, and Enter add the flight of the candidate that is shown and
never compute another. This is a step toward the one host of ADR-0283, which absorbs it: the scene
aim becomes one more input of that vocabulary.

**One undo step.** Every placement, from the plan, the 3D pane, or the keyboard, dispatches one
`floor/add-porch-steps`. Aims, ghost moves, and arrow keys dispatch nothing.

**Announcements.** Pointer moves are silent in both views, and a snap is not spoken. Arming says
the armed sentence. A placement says "Steps added". A click or Enter while the ghost floats shows
"Steps go on an open side" and stays armed. The keyboard path speaks each place (Part 4). In the
3D-only view the scene pane carries the live region and the visible notice of the tool feedback,
because the plan that carries them is not mounted. In the split view only the plan speaks, so
nothing is said twice.

**Arming with the plan hidden.** The 3D pane has no marks, and with the orbit camera no pointer aims
there. So whenever the placement is armed while the plan is hidden, by a click or a key on "Add
steps" there or by a switch to the 3D-only view while armed, the session puts the ghost on
`startingFlightPlace(porch)` and shows `porchStepsReadyInSceneSentence(name)` as the notice, which
the scene pane shows and speaks. The sentence names the keys and Walk and is the same in both camera
modes. The armed sentence "Click an open side of the porch to add steps" is not used there: with the
orbit camera a click on the 3D pane adds nothing.

**Escape.** One press returns to Select with nothing added and the ghost gone from both views, in
every view mode. The Escape rung moves from the plan to the shell for this.

**View switches.** A switch of view mode keeps the placement armed. A switch to the 3D-only view
shows the starting ghost and the notice, as arming there does. A switch back to a view with the plan
keeps the ghost where it is until the next aim or arrow key. After a placement the tool is Select
again in every view (ruling 5).

## Decisions this plan makes

These are engineering choices inside the owner's rulings. The owner can overrule any of them.

1. **One candidate gives the ghost and the placement.** `flightCandidate` gives what both views
   draw, and a placement dispatches the flight of the candidate that is shown. Nothing recomputes
   with other inputs.
2. **The ghost draws like a placed flight, faint.** The plan shapes and the 3D prisms are the ones
   a placed flight gets. A snapped ghost is fuller than a floating one.
3. **The ghost goes through the feedback context.** `ToolFeedback` gains `ghost` (plan shapes and
   3D prisms in one value) and the context gains `moveGhost`, which changes the ghost in silence as
   `moveOutline` does (ADR-0273).
4. **The marks stay in the plan.** The free open sides stay marked while the ghost shows. The 3D
   pane draws no marks; the snap is its signal (see "Follow-ups").
5. **Pointer moves are silent.** Only the keyboard path speaks a place.
6. **Out of reach the ghost floats, in both views.** This replaces "no ghost out of reach" of the
   first version (see the readings under "The owner's rulings"). Over a side with no room left the
   ghost floats too. A click while it floats refuses.
7. **In 3D the aim is the surface under the pointer**, not a fixed ground plane, with the float
   distance for the sky.
8. **The house hides the 3D ghost where it stands in front of it.** The ghost is depth-tested, not
   drawn over everything as the selection outline is.
9. **The walk-only rule is one gate in the bridge, and the orbit camera keeps every gesture.**
   `ScenePlacement` takes pointer input only in walk mode and draws the ghost in every mode. With
   the orbit camera a drag orbits and a click selects as today, so `selectionAllowed` does not
   change, and a selection that leaves the porch ends the placement as it does today. The other
   choice, a click that does nothing while armed, would keep the placement through a stray click
   and would make the 3D pane ignore a click it takes today. In walk mode a click places with the pointer captured, at the center of the view (ruling 8), with the aim dot and "Click to place" in the controls hint.
10. **A switch of view keeps the placement armed.** It replaces the return to Select of ADR-0287,
    for a tool that places in the scene. Other tools that keep the selection still return to
    Select.
11. **The armed tool has one session in the shell.** A tool with `useSession` is hosted by the
    shell, a tool with `usePointerHandlers` by the plan as today. No other tool moves in this plan.
12. **With the plan hidden, arming shows the ghost at the starting place and a visible sentence.**
    A pointer click and a key on "Add steps" do the same there, and so does a switch to the 3D-only
    view while armed. The sentence is "South steps 1 ready. Arrow keys move them, Enter adds them.
    In Walk, the center dot aims them and a click adds them" for the front porch. The name comes from `porchFlightNames`
    through `newFlightName`: the starting place lies west of the front porch's south flight, so the
    new flight is "South steps 1". It is a notice, so a mouse user reads it:
    with the orbit camera the keyboard is the one way to place in the 3D-only view, and the pane
    shows no marks. It does not depend on the camera mode, so the editor reads no camera mode.

## Decisions for the owner

One question remains. The first option is the recommendation. The walk-mode question of the first
version is ruled (rulings 6 and 7) and is gone from this list.

### Decision 1: which way the arrow keys move the ghost in the 3D-only view (cycle 29)

Answered on 2026-12-22 (ruling 9): option A.

The arrow keys move the candidate 100 mm per press along the plan's axes. In the 3D-only view the
camera can look from any side, so "right" on the plan can be left on screen. Ruling 7 gives this
more weight than it had: with the orbit camera the arrow keys are the one way to move the ghost in
the 3D-only view.

- **A. The arrow keys follow the camera in the 3D-only view (recommended).** Up moves the ghost
  away from you and Right moves it to your right, along the plan axis nearest to each, in both
  camera modes. In the plan and split views the arrows follow the plan as in every other tool.
- **B. The arrow keys follow the plan in every view.** One rule, and cycle 29 drops. In the 3D-only
  view the user finds the direction by trying a key.

## Contract

Names the tests import. Signatures may gain fields, not lose them.

```ts
// core/porch/new-flight-preview.ts (new; exported from core/index.ts)
export interface NewFlightPreview {
  /** The flight a placement at the place adds, in the wound frame, as `withNewPorchSteps` gives it. */
  readonly flight: PorchSteps
  /** The flight derived down to the grade, as `porchFlights` gives it for the wound porch. */
  readonly derived: PorchFlight
  /** The flight's two ends on the deck edge, in plan millimeters, counterclockwise. */
  readonly span: readonly [Point, Point]
}
/** Undefined where `withNewPorchSteps(porch, place)` is undefined. */
export function newFlightPreview(
  porch: Porch,
  place: NewFlightPlace,
  context: PorchContext,
): NewFlightPreview | undefined
/** How far a new flight reaches out from the deck edge: its treads times their depth; 0 with none. */
export function newFlightRun(porch: Porch, context: PorchContext): number

// core/porch/new-porch-steps.ts
/**
 * The middle of the longest free stretch of any open edge, in the wound frame, or undefined when no
 * open edge has room. A tie goes to the edge first in the wound outline, then the stretch earlier
 * along it.
 */
export function startingFlightPlace(porch: Porch): NewFlightPlace | undefined
// After cycle 28: withNewPorchSteps(porch, at: NewFlightPlace), `at` required.

// core/scene/porch-plan-lines.ts (exported from core/index.ts)
/** The treads of one flight, then its arrow up to the deck. Nothing for a flight with no tread. */
export function porchFlightPrimitives(flight: PorchFlight): PlanPrimitive[]

// core/porch/flight-candidate.ts (new; exported from core/index.ts)
export interface FlightAim {
  /** Where the user points, in plan millimeters. */
  readonly point: Point
  /** The snap radius at that point, in millimeters. */
  readonly snapRadiusMm: number
  /** How far above the grade the point floats, in millimeters. 0 in the plan and on the ground. */
  readonly lift: number
}
/** A flight as a view draws it: derived down to the grade, with its span and its lift. */
export interface DrawnFlight {
  readonly derived: PorchFlight
  readonly span: readonly [Point, Point]
  readonly lift: number
}
export type FlightCandidate =
  | { readonly kind: 'snapped'; readonly place: NewFlightPlace; readonly preview: NewFlightPreview }
  | ({ readonly kind: 'floating' } & DrawnFlight)
/** Undefined when no open edge of the porch has room for a flight. */
export function flightCandidate(
  porch: Porch,
  aim: FlightAim,
  context: PorchContext,
): FlightCandidate | undefined
/** The flight a view draws for a candidate of either kind. The lift of a snapped one is 0. */
export function candidateFlight(candidate: FlightCandidate): DrawnFlight

// core/scene/scene-aim.ts (new; exported from core/index.ts)
export interface SceneAim {
  /** The eye, in world millimeters. */
  readonly origin: Vector3
  /** The unit direction of the ray through the pointer. */
  readonly direction: Vector3
  /** The deciding hit of the ray on the scene, absent when it hits nothing. */
  readonly hit?: { readonly point: Vector3; readonly distance: number }
  /** Millimeters one screen pixel covers at one millimeter from the eye. */
  readonly pixelSpread: number
}

// core/scene/placement-ghost.ts (new; exported from core/index.ts)
export interface GhostPrism {
  /** The footprint in plan millimeters. */
  readonly footprint: readonly Point[]
  /** World heights in millimeters. */
  readonly bottom: number
  readonly top: number
}
export interface PlacementGhost {
  readonly prisms: readonly GhostPrism[]
  /** An opaque CSS color. */
  readonly color: string
  readonly snapped: boolean
}

// core/porch/flight-aim-from-scene.ts (new; exported from core/index.ts)
export const FLOAT_MIN_DISTANCE_MM = 2000
export interface SceneAimSetting {
  readonly porch: Porch
  readonly context: PorchContext
  /** The snap radius in screen pixels. */
  readonly pixelRadius: number
}
export function flightAimFromScene(aim: SceneAim, setting: SceneAimSetting): FlightAim

// core/porch/flight-ghost-prisms.ts (new; exported from core/index.ts)
export function flightGhostPrisms(candidate: FlightCandidate, context: PorchContext): GhostPrism[]

// engine/scene/aim-scene.ts (new; exported from engine/index.ts)
export interface SceneAimAt extends ScenePickAt {
  readonly viewportHeightPx: number
}
export function aimSceneAt(request: SceneAimAt): SceneAim
// SceneView gains: aim(request: Omit<SceneAimAt, 'root'>): SceneAim

// engine/scene/placement-ghost.ts (new; exported from engine/index.ts)
export function createPlacementGhostGroup(): THREE.Group
export function reconcilePlacementGhost(group: THREE.Group, ghost: PlacementGhost | null): void

// bridge/scene-placement/scene-placement-store.ts (new; exported from bridge/index.ts)
export interface ScenePlacement {
  readonly ghost: PlacementGhost | null
  readonly onAim: (aim: SceneAim) => void
  /** A click in the 3D pane, with the aim through its center. */
  readonly onPlace: (aim: SceneAim) => void
}
export interface ScenePlacementStore {
  get(): ScenePlacement | null
  set(placement: ScenePlacement | null): void
  subscribe(listener: () => void): () => void
}
export function createScenePlacementStore(): ScenePlacementStore
// bridge/react/scene-placement-context.tsx (new; exported from bridge/index.ts)
export function ScenePlacementProvider(props: {
  store: ScenePlacementStore
  children: ReactNode
}): JSX.Element
/** Null when no provider is mounted, as in the harness. */
export function useScenePlacementStore(): ScenePlacementStore | null
// bridge/react/scene-placement-gate.ts (new)
/** True only while a placement is held, the camera mode is walk, and the canvas holds the pointer. */
export function placementTakesPointer(state: {
  readonly held: boolean
  readonly mode: 'orbit' | 'walk'
  readonly locked: boolean
}): boolean
// bridge/react/scene-selection-gate.ts: selectionAllowed is unchanged.

// editor/tools/tool-entry.ts
export interface ToolSceneHandlers {
  readonly onAim: (aim: SceneAim) => void
  readonly onPlace: (aim: SceneAim) => void
}
export interface ToolSession {
  readonly plan?: ToolPointerHandlers
  readonly scene?: ToolSceneHandlers
}
// ToolEntry gains, in place of usePointerHandlers for a tool that has it:
//   readonly useSession?: () => ToolSession
//   readonly placesInScene?: true   // stays armed while the plan is hidden

// editor/tools/armed-tool-session.tsx (new)
export function ArmedToolSessionHost(props: { children: ReactNode }): JSX.Element
export function useArmedToolSession(): ToolSession | undefined

// editor/tools/tool-feedback-context.ts
export interface GhostShape {
  readonly points: readonly Point[]
  /** A polygon when true, a polyline when false. */
  readonly closed: boolean
}
export interface ToolGhost {
  readonly shapes: readonly GhostShape[]
  readonly prisms: readonly GhostPrism[]
  readonly snapped: boolean
}
// ToolFeedback gains: readonly ghost?: ToolGhost
// ToolFeedbackValue gains, keeping the rest and raising no attempt:
//   readonly moveGhost: (ghost: ToolGhost | undefined, candidate?: Point) => void
// A sibling of useReturnToSelect: arm a tool and show feedback in one update.
export function useArmTool(): (tool: ToolId, feedback: ToolFeedback) => void

// editor/elements/porch/porch-tool-messages.ts
export const PORCH_STEPS_OUT_OF_REACH_SENTENCE = 'No open side within reach'
/**
 * "South steps 1, position " and the position as `formatAdaptiveLength` gives it in the project's
 * units, not the text of the inspector's Position field (ruled during Part 4).
 */
export function porchStepsGhostSentence(name: string, position: number, units: UnitSystem): string
/** "South steps 1 ready. Arrow keys move them, Enter adds them, Escape cancels" */
export function porchStepsReadySentence(name: string): string
/** "South steps 1 ready. Arrow keys move them, Enter adds them. In Walk, the center dot aims them and a click adds them" */
export function porchStepsReadyInSceneSentence(name: string): string
```

The DOM the tests read. In the plan the ghost's polygons carry `data-testid="plan-tool-ghost"` and
the class `plan-overlay__tool-ghost`, its polylines `data-testid="plan-tool-ghost-line"` and the
class `plan-overlay__tool-ghost-line`, and a floating ghost adds `data-floating="true"` and the
class `plan-overlay__tool-ghost--floating` to each. Points are screen pixels; the test support
turns them back into plan millimeters with the viewport, as `markedSides` does for the marks. In the
scene pane the tool status is `data-testid="scene-tool-status"` (a `role="status"` region) and the
notice `data-testid="scene-tool-notice"`. The 3D ghost is read in editor tests from
`ScenePlacementStore.get().ghost`, never from a canvas. Editor tests call the store's handlers
directly and set no camera mode: the walk-only gate is tested in the bridge (cycles 20 and 21).

## Parts and cycles

| Part | Cycles   | What                                                             | Layers         |
| ---- | -------- | ---------------------------------------------------------------- | -------------- |
| 1    | 1 to 5   | The flight a place gives, and the candidate of an aim            | core           |
| 2    | 6 to 7   | The ghost channel and the session of the armed tool              | editor         |
| 3    | 8 to 11  | The pointer ghost and the click, in the plan                     | editor         |
| 4    | 12 to 14 | The keyboard path                                                | editor         |
| 5    | 15 to 16 | The aim from a 3D ray, and the ghost's prisms                    | core           |
| 6    | 17 to 18 | The engine's aim and its ghost group                             | engine         |
| 7    | 19 to 22 | The placement channel of the 3D pane, walk mode, and the harness | bridge, app    |
| 8    | 23 to 28 | The 3D pane places steps in walk mode, and the 3D-only view      | editor, core   |
| 9    | 29       | Camera-relative arrows (the owner's decision)                    | bridge, editor |

Twenty-nine cycles with the recommended option. Under decision 1 B, cycle 29 drops. Cycles 1 to 28
keep the numbers of the first version: the walk click, which was cycle 29 there, is now part of
cycle 21, and the arrows moved from cycle 30 to cycle 29.

The default is one pull request. If it must land in two, the clean cut is after Part 4: the plan
and split views then have the ghost, the click, and the keyboard path, and the 3D-only view still
behaves as today.

### Part 1: core

### Cycle 1: A place on an open edge gives the flight a placement adds and its treads down to the ground

- **Tests.** `core/porch/new-flight-preview.test.ts` (new), with the samples of
  `core/porch/porch-steps-test-support.ts` and `porch-inside-corner-samples-test-support.ts`:
  - On a rectangle porch whose deck is four risers above the grade, a place at the middle of the
    south edge gives a flight equal to `withNewPorchSteps(porch, place).at(-1)` but for its id,
    `derived.riserCount` 4, three treads, the outer corners of the last tread 3 x 280 mm out from the
    edge, and a span 1200 long centered on the place.
  - A place over a flight already on the edge gives a flight flush beside it in the nearest gap, and
    the two do not overlap. A second place beside that gives a third on the same edge while a gap
    holds one.
  - A deck at the grade gives zero risers and no tread, and still a span. A deck one riser high gives
    one riser, no tread, and a span.
  - A place on an attached edge, an unknown edge, or an edge with no gap left gives undefined.
  - The porch stored clockwise gives the same preview as stored counterclockwise.
  - On `wrapAroundPorch` a place on the short end of an arm gives a flight narrowed to that edge.
- **Implementer.** `core/porch/new-flight-preview.ts` (new), `core/index.ts`. Derive the treads with
  `porchFlights({ ...wound, steps: [flight] }, porchLevels(wound, context))`.

### Cycle 2: A new flight reaches out from the deck by its treads

- **Tests.** `core/porch/new-flight-run.test.ts` (new): four risers give 3 x 280; one riser gives 0;
  a deck at or below the grade gives 0; a higher deck gives a longer run; the run is the outward
  extent of `newFlightPreview(...).derived` for any place.
- **Implementer.** `core/porch/new-flight-preview.ts`.

### Cycle 3: One flight's plan shapes are the ones the placed flight draws

- **Tests.** `core/scene/porch-flight-primitives.test.ts` (new):
  - For a porch node with two flights, `porchStepPrimitives(node)` equals
    `porchFlightPrimitives(flight)` of each flight in order, concatenated. This pins today's output.
  - A flight with three treads gives three polygons, then a shaft, then an arrowhead. A flight with
    no tread gives nothing.
- **Implementer.** `core/scene/porch-plan-lines.ts`, `core/index.ts`. No plan story baseline changes.

### Cycle 4: The starting place is the middle of the longest free stretch

- **Tests.** `core/porch/starting-flight-place.test.ts` (new):
  - A rectangle porch with no flight: the middle of its longest open edge.
  - The case of the issue comment of 20 December: an L whose long front edge holds one flight with
    room for more beside it, and whose arm has a free short end. The place is in the long edge's
    free stretch, not on the arm.
  - Two stretches of one length: the edge first in the wound outline, then the earlier stretch.
  - No open edge with room: undefined. A porch stored clockwise: the same place.
  - `withNewPorchSteps(porch, startingFlightPlace(porch))` always gives a flight when the place is
    defined.
- **Implementer.** `core/porch/new-porch-steps.ts`, `core/index.ts`.

### Cycle 5: An aim gives a snapped candidate within reach and a floating one beyond it

- **Tests.** `core/porch/flight-candidate.test.ts` (new):
  - An aim just outside the middle of the east edge gives `kind: 'snapped'` with
    `openEdgeAt(porch, point, reach)` as its place and `newFlightPreview` there as its preview.
  - The reach is the aim's snap radius plus `newFlightRun`: 1 mm inside it snaps and 1 mm beyond it
    floats, outside the deck and inside it. A larger snap radius reaches farther by the same amount.
  - A floating candidate has the treads, risers, and width of the preview at the nearest point of
    `freeOpenEdgeSegments(porch)`, turned as there, with the middle of the outer edge of its lowest
    tread at the aim point within 1 mm. A flight with no tread has the middle of its span there.
  - A floating candidate keeps the aim's lift. A snapped one has none: `candidateFlight` gives lift
    0 and the preview's flight unmoved, whatever the aim's lift.
  - An aim nearer an attached edge than any open edge floats. An aim over an edge whose flights
    leave no room floats.
  - A porch with no open edge with room gives undefined.
  - Moving the aim across the reach moves the foot of the flight by no more than the snap radius.
  - The porch stored clockwise gives the same candidate.
- **Implementer.** `core/porch/flight-candidate.ts` (new), `core/index.ts`.

### Part 2: the ghost channel and the session

### Cycle 6: The feedback context carries a ghost, and the plan draws it faint

- **Tests.**
  - `editor/plan/tool-feedback-layer-ghost.test.tsx` (new): a closed shape draws one
    `plan-tool-ghost` polygon and an open one a `plan-tool-ghost-line` polyline, at the screen points
    of the viewport; a ghost that is not snapped carries `data-floating="true"` and the floating
    class on each shape; the layer draws a ghost with no outline, mark, or candidate; it stays
    `aria-hidden` with no pointer events; marks and ghost draw together; the prisms draw nothing in
    the plan.
  - `editor/tools/tool-feedback-ghost.test.tsx` (new), through the provider: `moveGhost` keeps the
    notice and the announcement and does not raise `attempt`; with a second argument it moves the
    candidate too; `moveGhost(undefined)` removes the ghost and keeps the marks; `clear()` and a
    change of tool remove it; `useArmTool()(id, feedback)` arms the tool and shows the feedback in
    one update, so the feedback survives the change of tool.
  - `editor/plan/plan-overlay.css.test.ts`: the ghost classes stroke and fill with
    `var(--color-canvas-ghost)`, the fill at `fill-opacity: 0.35`, the floating modifier at
    `fill-opacity: 0.12`, and the polylines have no fill.
  - Story `GhostOfAFlight` in `editor/plan/tool-feedback-layer.stories.tsx`: three marked sides, a
    snapped ghost flight of three treads with its arrow and span, and a floating one beside it. Its
    play function counts the polygons of each.
- **Implementer.** `editor/tools/tool-feedback-context.ts`, `editor/tools/tool-feedback-provider.tsx`,
  `editor/plan/tool-feedback-layer.tsx`, `editor/plan/plan-overlay.css`.

### Cycle 7: A tool with a session is hosted by the shell and gives the plan its handlers

- **Tests.**
  - `editor/tools/armed-tool-session.test.tsx` (new), with test tool entries: the host calls
    `useSession` of the armed tool and `useArmedToolSession()` gives its result; nothing for a tool
    with `usePointerHandlers` and for Select; a change of tool unmounts the old session and mounts
    the new one (state does not leak); the session stays mounted while the plan is hidden and when
    the view mode changes.
  - `editor/plan/active-tool-pointer-host-session.test.tsx` (new): for a tool with `useSession` the
    plan's pointer events reach the session's `plan` handlers; a tool with `usePointerHandlers`
    works as today.
  - Story for `ArmedToolSessionHost` (ADR-0111), with a test tool that shows what it receives.
- **Pins expected to pass on arrival:** the existing `active-tool-pointer-host` tests.
- **Implementer.** `editor/tools/tool-entry.ts`, `editor/tools/armed-tool-session.tsx` (new),
  `editor/plan/active-tool-pointer-host.tsx`, `editor/shell/shell-providers.tsx` (mount the host
  inside `ToolFeedbackProvider` and `ViewportProvider`, above both panes).

### Part 3: the pointer ghost in the plan

New support file for Parts 3, 4, and 8: `editor/elements/porch/porch-steps-ghost-test-support.ts`
with `ghostTreads()` and `ghostSpan()` (plan millimeters read back from the DOM), `ghostFloats()`,
`moveOver(point)`, and `leavePlan()`. It builds on `mountSelectedPorch` and does not grow
`porch-steps-test-support.tsx`, which is at the 300-line limit.

### Cycle 8: While armed, a ghost flight follows the pointer, snaps in reach, and floats beyond

- **Tests.** `editor/elements/porch/porch-steps-ghost.test.tsx` (new):
  - Before any pointer move no ghost shows; the marks do.
  - A move just outside the middle of the east side shows the treads and span of
    `flightCandidate(porch, aim, context)`, snapped, in plan millimeters within 1 mm.
  - A move along the side moves the ghost with it; a move nearer the south side moves it there.
  - A move over the flight already on a side shows the ghost flush beside that flight, not over it.
  - A move beyond the reach of every open side shows the ghost floating with its foot at the
    pointer, and one back in reach shows it snapped again.
  - A move over a side whose flights leave no room shows the ghost floating.
  - Leaving the plan takes the ghost away.
  - A higher deck over the ground (a smaller `deckDrop`, or a lower grade) shows more treads. A
    grade lowered while armed shows them at the next pointer move.
  - No pointer move dispatches a command, and the live region keeps the armed sentence.
  - These tests read the ghost's plan shapes only. Its prisms are an empty list until cycle 26.
- **Implementer.** `editor/elements/porch/porch-steps-tool.ts` (`useSession` in place of
  `usePointerHandlers`), a new `editor/elements/porch/use-porch-steps-session.ts` (the armed
  sentence, the marks, the last candidate, the plan handlers through `usePlanGesture`), a new
  `porch-steps-ghost.ts` (candidate to `ToolGhost`), a new `use-porch-steps-candidate.ts` (the
  candidate at a plan point), and `use-porch-steps-tool.ts` reduced or removed. A porch change (an
  undo while armed) takes the ghost away, and it is drawn again at the next pointer move. (Since
  2026-12-23 the ghost stays and is drawn again over the changed porch, see ADR-0293.)

### Cycle 9: A click adds the flight the ghost shows, and an open side takes several

- **Tests.** `editor/elements/porch/porch-steps-ghost-press.test.tsx` (new):
  - A press after a move adds one flight whose derived treads are the snapped ghost's, says "Steps
    added", returns to Select, and keeps the porch selected; one undo removes it.
  - Two rounds of arming and pressing at the same point of one side give two flights on that side,
    the second flush beside the first, and the side's third press goes into the next free stretch.
  - A press while the ghost floats shows "Steps go on an open side" and the marks, adds nothing, and
    stays armed with the ghost still floating; the next move in reach snaps it.
  - A touch tap with no move before it adds the flight the ghost there would show.
- **Pins expected to pass on arrival:** the existing `porch-steps-placement.test.tsx` cases.
- **Implementer.** `editor/elements/porch/use-porch-steps-session.ts`.

### Cycle 10: The ghost snaps as far out as the flight would reach

- **Tests.** `editor/elements/porch/porch-steps-ghost-reach.test.tsx` (new):
  - A point outside the east side at the snap radius plus the run less 1 mm snaps, and 1 mm beyond
    floats; a press at each adds a flight and refuses, in that order.
  - Inside the deck the same reach holds.
  - Zooming in shortens the snap part of the reach and not the run part.
  - A point nearer an attached edge than any open edge floats.
- **Implementer.** `editor/elements/porch/use-porch-steps-session.ts` as needed.

### Cycle 11: The ghost goes whenever the placement ends

- **Tests.** `editor/elements/porch/porch-steps-ghost-ends.test.tsx` (new): the ghost goes, with the
  marks, when a press adds the flight, on Escape, when another tool is chosen, when an undo removes
  the porch, and when another floor becomes active. An undo that frees room on a side while armed
  moves the ghost into it at the next move. A switch to the 3D-only view still returns to Select
  here; cycle 27 changes that.
- **Pins expected to pass on arrival:** most of these, from the provider's clear on a change of
  tool. The test author lists which.
- **Implementer.** `editor/elements/porch/use-porch-steps-session.ts` as needed.

### Part 4: the keyboard (ruling 1)

### Cycle 12: Enter or Space on "Add steps" arms the placement with the ghost at the starting place

- **Tests.** `editor/elements/porch/porch-steps-keyboard-ghost.test.tsx` (new):
  - From Select, in the plan and the split view, Enter or Space on "Add steps" dispatches nothing,
    arms "Add steps", shows the snapped ghost at `startingFlightPlace(porch)`, and says
    `porchStepsReadySentence("South steps 1")` for the front porch (the name from
    `porchFlightNames` through `newFlightName`).
  - The focus stays on "Add steps".
  - A held Enter arms once and adds nothing.
- **Retrofits in the same RED:** `porch-steps-added-by-keyboard.test.tsx`,
  `porch-steps-armed-keyboard.test.tsx`, the keyboard case of `porch-steps-more-flights.test.tsx`,
  `porch-steps-held-key.test.tsx`, `porch-steps-arming.test.tsx`, and `porch-steps-marks.test.tsx`.
  Each expected "adds at once" becomes "arms with the ghost", and the add moves to Enter in cycle 14. `porch-inspector-add-remove-steps.test.tsx` stays as it is: it renders the list with no
  placement, where a press still adds at once through `onAdd` until cycle 28. Delete no case without replacing it. The 3D-only
  cases of `porch-steps-view-modes.test.tsx` stay as they are until cycle 27.
- **Implementer.** `editor/elements/porch/porch-steps-list.tsx`, `porch-steps-props.ts`,
  `porch-flight-names.ts` (`newFlightName`), `use-steps-placement.ts`, `use-porch-steps-session.ts`
  (seed from `feedback.candidate` on mount), `porch-tool-messages.ts`. The keyboard arm calls
  `useArmTool()` with the candidate at the starting place's point on its edge, which
  `startingFlightPoint(porch)` in `core/porch/new-porch-steps.ts` gives.

### Cycle 13: The arrow keys move the ghost along the open sides

- **Tests.** `editor/elements/porch/porch-steps-keyboard-walk.test.tsx` (new):
  - With the ghost on the middle of the south side, ArrowRight moves the candidate 100 mm east and
    the ghost's position 100 mm along the side; each press says
    `porchStepsGhostSentence(name, position, units)` in the project's units.
  - Pressing on past a flight on the same side puts the ghost in the next free stretch beyond it.
  - Pressing on past the south-east corner brings the ghost onto the east side.
  - ArrowDown far enough out of reach floats the ghost and says "No open side within reach";
    ArrowUp back snaps it and says its sentence again.
  - A pointer move after arrow keys moves the ghost to the pointer and the candidate with it, in
    silence.
  - The arrows work with the focus on "Add steps" and on the porch's proxy on the plan
    (`takesPlanKeys`), and not in a text field. No arrow press dispatches a command.
- **Implementer.** `editor/elements/porch/porch-steps-tool.ts` (`takesPlanKeys: true`), a new
  `editor/elements/porch/use-porch-steps-tool-keys.ts` called from the session, so the keys work
  with the plan hidden too. The candidate is the ADR-0115 point; ADR-0283 decision 2 asks for one
  candidate the arrows move, not a tool-specific walk. The keyboard aim uses `useSnapRadiusMm()`
  and lift 0.

### Cycle 14: Enter or Space adds the flight at the ghost, and Escape ends the placement

- **Tests.**
  - `editor/elements/porch/porch-steps-keyboard-place.test.tsx` (new): Enter or Space with the focus
    on the armed "Add steps" or on the porch's proxy adds the snapped ghost's flight in one undo
    step, says "Steps added", returns to Select, and ends with the focus on "Add steps" (it
    stays there from the button and moves back there from the proxy); after a pointer
    arm and a move, Enter adds at the pointer's ghost; Enter while the ghost floats or with no ghost
    shows "Steps go on an open side" and stays armed; Escape returns to Select in one press with
    nothing added and the ghost gone, and is not claimed.
  - `editor/plan/keyboard-guard-armed-control.test.ts` (new): Enter and Space on a button marked
    `data-armed-tool-control` while it is `aria-pressed="true"` belong to the tool, as on the armed
    tool chip; on the same button unpressed they belong to the button. The guard names no porch.
- **Implementer.** `editor/plan/keyboard-guard.ts`, `editor/elements/porch/add-porch-part-button.tsx`
  (pressed and marked while its placement is armed), `use-porch-steps-tool-keys.ts`.

### Part 5: core for the 3D pane

### Cycle 15: A ray from the 3D pane gives the aim: the hit, or a point floating in front of the eye

- **Tests.** `core/porch/flight-aim-from-scene.test.ts` (new), with invented rays over the sample
  porch:
  - A hit on the ground gives the plan point `worldToPlan(hit.point)` and lift 0.
  - A hit above the ground (a wall face, the porch roof) gives its plan point and the lift of its
    height above the grade.
  - With no hit the anchor is on the ray at the distance from the eye to the middle of the porch's
    deck; nearer than `FLOAT_MIN_DISTANCE_MM` it is at that minimum.
  - An anchor that would be below the grade is where the ray meets the grade, with lift 0. A hit
    below the grade is treated the same way.
  - The snap radius is `pixelRadius * pixelSpread * distance from the eye to the anchor`: twice the
    distance gives twice the radius.
  - A floor with a nonzero elevation and a site with a grade below the floor give lifts measured
    from that grade.
  - Property: the aim of a ground hit at plan point P, fed to `flightCandidate`, gives the candidate
    of a plan aim at P with the same snap radius.
- **Implementer.** `core/scene/scene-aim.ts` (new), `core/porch/flight-aim-from-scene.ts` (new),
  `core/index.ts`.

### Cycle 16: A candidate gives the prisms of its 3D ghost

- **Tests.** `core/porch/flight-ghost-prisms.test.ts` (new):
  - A snapped candidate with three treads gives three prisms whose footprints are the treads'
    corners, with `bottom` at the grade and `top` at each tread's top, as world heights (the floor's
    elevation added).
  - A floating candidate gives the same prisms moved with its flight and raised by its lift.
  - A flight with no tread gives one plate across its span on the deck face, from the grade to the
    deck top, of a named thickness; a deck at the grade gives none.
  - A floor at an elevation of 3000 gives heights 3000 higher.
- **Implementer.** `core/scene/placement-ghost.ts` (new, types), `core/porch/flight-ghost-prisms.ts`
  (new), `core/index.ts`.

### Part 6: engine

### Cycle 17: The scene view reports where a pointer ray lands

- **Tests.**
  - `engine/scene/aim-scene.test.ts` (new), with small invented roots: the aim carries the ray's
    origin and unit direction; a ray onto a slab gives the hit point and its distance; a ray that
    misses gives no hit; a faded mesh and a `THREE.Line` in front are passed through; a wall that
    nearly ties with the ground wins, as in `pickScene`; `pixelSpread` is
    `2 * tan(fov / 2) / viewportHeightPx` for a perspective camera; the result holds plain numbers
    only.
  - `engine/scene-view/scene-view-aim.test.ts` (new): `view.aim` casts at the view's latest root
    after an update.
- **Implementer.** `engine/scene/aim-scene.ts` (new), `engine/scene/pick-scene.ts` (share the
  filter and the deciding hit, no copy), `engine/scene-view/scene-view.ts`, `engine/index.ts`.

### Cycle 18: The placement ghost draws see-through prisms that cast no shadow

- **Tests.** `engine/scene/placement-ghost.test.ts` (new):
  - A ghost of three prisms gives three meshes whose world boxes are the prisms' (footprint through
    `planToWorld`, bottom to top), each with its edge lines.
  - The material is unlit and `transparent` with `depthWrite` false and `depthTest` true, in the
    ghost's color; opacity is the snapped constant for a snapped ghost and the lower floating
    constant otherwise.
  - No object of the group casts or receives a shadow, and none is enrolled in the near-wall fade.
  - Reconciling with another ghost replaces the meshes and disposes the old geometries; `null`
    empties the group; reconciling twice with an equal ghost builds nothing new.
  - A scene that holds a root and the ghost group beside it: `pickSceneAt` and `aimSceneAt` on the
    root never return the ghost, and `sceneBounds(root)` is unchanged.
- **Implementer.** `engine/scene/placement-ghost.ts` (new), `engine/index.ts`. Check how the
  ambient-occlusion pass treats glass panes and treat the ghost the same way.

### Part 7: bridge

### Cycle 19: A store carries the placement the editor asks of the 3D pane

- **Tests.** `bridge/scene-placement/scene-placement-store.test.ts` (new): starts at null; `set`
  notifies subscribers once per change and not for the same value; unsubscribing stops the calls.
  `bridge/react/scene-placement-context.test.tsx` (new): the hook gives the provider's store and
  null with no provider.
- **Implementer.** `bridge/scene-placement/scene-placement-store.ts` (new),
  `bridge/react/scene-placement-context.tsx` (new), `bridge/index.ts`.

### Cycle 20: The 3D pane draws the held ghost in every camera mode, and aims and places in walk mode only

Changed on 2026-12-22: the pointer-move, pointer-leave, and click-tolerance cases below are gone.
The addendum lists the cases that replaced them.

- **Tests.**
  - `bridge/react/scene-placement-gate.test.ts` (new): `placementTakesPointer` is true only while a
    placement is held and the mode is walk.
  - `bridge/react/scene-placement.test.tsx` (new), on the pattern of `scene-pick-test-support.ts` (a
    stub canvas, no WebGL), with a new `bridge/react/scene-placement-test-support.ts`:
    - With no store or a null placement, pointer events call nothing and no group is on the scene,
      in both modes.
    - In walk mode a pointer move calls `onAim` with the view's aim at the pointer's NDC, and a
      pointer leave calls `onLeave`.
    - In walk mode a press and release within the click tolerance calls `onPlace` once with the aim
      at the release; a press, a move past the tolerance, and a release calls no `onPlace`; a
      secondary button places nothing.
    - In orbit mode, with a placement held, a move, a leave, and a click call no handler.
    - A change of the mode to walk while a placement is held starts the listening without a
      remount, and a change back to orbit stops it.
    - In both modes the ghost group is attached to the persistent scene, not the root, reconciled on
      each change of the store's ghost, removed on unmount, and each change requests a frame.
  - The component needs a live canvas, so it gets no story. The test author adds it and the
    context module of cycle 19 to `scripts/story-coverage/uncovered-components.ts` with the reason
    their bridge siblings give.
- **Implementer.** `bridge/react/scene-placement-gate.ts` (new), `bridge/react/scene-placement.tsx`
  (new; the camera mode is a prop). Reuse `isClick` and the NDC helper of the selection click; no
  copy.

### Cycle 21: The live 3D pane mounts the placement, and in walk mode a click places and does not capture the pointer

Changed on 2026-12-22: `walk-placement-click.test.tsx` now expects a click to capture while a
placement is held, `bridge/react/walk-pointer-capture.ts` is deleted, and the pane has no
`crosshair` cursor. The addendum lists the files.

- **Tests.**
  - `bridge/react/live-scene-view-placement.test.tsx` (new): with a placement in the store and the
    walk mode, a canvas click places; with the orbit mode a canvas click calls no `onPlace` and
    selects exactly as with no placement held; when the eye moves under a still pointer in walk mode
    the pane aims again with the last pointer position; a rebuilt root keeps the ghost, in both
    modes.
  - `bridge/react/walk-placement-click.test.tsx` (new): in walk mode with a placement held, a canvas
    click does not call `requestPointerLock`; with none held a click captures as today; a placement
    that starts while the pointer is captured calls `document.exitPointerLock()`; W, A, S, and D
    still walk while a placement is held; ending the placement restores click-to-capture without a
    restart of the walk session (the walk pose is kept).
  - `bridge/react/scene-pane-shell-placement.test.tsx` (new): while a placement takes the pointer
    the pane's cursor is `crosshair` and the first line of the walk controls hint is "Click to
    place"; with the orbit mode, and with no placement held, the cursor and the hint are today's.
  - `bridge/react/placement-ghost-matches-placed-flight.test.ts` (new, a pin expected to pass on
    arrival): for a porch fixture with one flight, the world box of the built steps meshes equals
    the world box of the ghost of a snapped candidate at the same place, within 1 mm. This guards
    the floor frame and the axis map.
- **Pins expected to pass on arrival:** `scene-selection-gate.test.ts` and the existing walk tests,
  unchanged.
- **Implementer.** `bridge/react/live-scene-view.tsx`, `bridge/react/walk-camera-controls.tsx` (read
  the store at the click; do not restart the walk session), `bridge/react/scene-placement.tsx`,
  `bridge/react/scene-pane-shell.tsx`, `bridge/react/camera-controls-hint.tsx`.

### Cycle 22: The scene harness draws a placement ghost for two porch scenes

- **Tests.**
  - `bridge/react/porch-ghost-harness-fixtures.test.ts` (new): the harness knows the scenes
    `porch-steps-ghost` and `porch-steps-ghost-floating`; the first gives a snapped ghost beside the
    placed flight of the porch fixture, on the same side and not over it; the second gives a
    floating ghost over the lawn in front of the porch; both come from `flightCandidate` and
    `flightGhostPrisms` for the fixture's porch at a fixed aim; every other scene gives no ghost.
  - `bridge/react/scene-harness-view-ghost.test.tsx` (new): for a scene with a ghost the harness
    puts one placement ghost group on the scene beside the root, in the ghost color it is handed,
    before it reports ready; for a scene without one it adds no group.
- **Implementer.** `bridge/react/porch-harness-fixtures.ts` or a new sibling file,
  `bridge/react/scene-harness-view.tsx`, `bridge/react/harness-fixtures.ts`, and `app/app.tsx` (the
  fixed ghost color, passed as the drafting backdrop is). The baselines follow in a `test(e2e):`
  commit (see "Journey, stories, and baselines").

### Part 8: the 3D pane places steps in walk mode, and the 3D-only view

### Cycle 23: The shell hands the armed tool's scene handlers and ghost to the 3D pane

- **Tests.** `editor/shell/scene-placement-link.test.tsx` (new), with a test tool: while a tool with
  scene handlers is armed, the `ScenePlacementStore` holds its handlers; the store's ghost is the
  feedback ghost's prisms with `snapped` and the opaque color resolved from `--color-canvas-ghost`;
  no ghost in the feedback gives a null ghost and keeps the handlers; Select, a tool without scene
  handlers, and an unmount give a null placement. Story `ScenePlacementLink`, which lists what the
  store holds for a test tool.
- **Implementer.** `editor/shell/scene-placement-link.tsx` (new, a render-nothing layer),
  `editor/shell/shell-providers.tsx` (make the store, mount the provider and the link),
  a small `resolveGhostColor` beside `resolveDraftingBackdrop`.

### Cycle 24: With the plan hidden, the 3D pane speaks and shows the tool's sentences

- **Tests.** `editor/shell/scene-tool-status.test.tsx` (new): in the 3D-only view an announcement
  of the feedback is in the `scene-tool-status` region and a notice is visible in
  `scene-tool-notice`; a transient sentence is spoken once; in the split and plan views the scene
  pane renders neither, so one region speaks; the pane's failure announcer still works beside it.
  Story `SceneToolStatus` with a notice.
- **Implementer.** `editor/shell/scene-tool-status.tsx` (new), `editor/shell/scene-pane.tsx`. Share
  the speech and notice parts with `StatusLayer` of the plan through a module under
  `editor/tools/`; no copy.

### Cycle 25: Escape and the end of a sentence work in every view

- **Tests.**
  - `editor/shell/escape-to-select-in-every-view.test.tsx` (new): with a tool armed, Escape returns
    to Select in the plan, split, and 3D-only views, once per press; with Select active it does what
    it does today.
  - `editor/plan/use-end-of-tool-sentence.test.tsx`: a sentence under Select ends when the view mode
    changes, and stands while the 3D-only view stays; the selection and project rules are unchanged.
    Retrofit the case that pins "a hidden plan ends it".
- **Pins expected to pass on arrival:** every existing Escape ladder test (ADR-0155).
- **Implementer.** `editor/shell/shell-providers.tsx` (call `useEscapeToSelect` from a shell layer),
  `editor/plan/plan-view.tsx` (remove the call), `editor/plan/use-end-of-tool-sentence.ts`.

### Cycle 26: An aim in the 3D pane moves the ghost in both views, and a click there adds the flight

- **Tests.** `editor/elements/porch/porch-steps-in-the-3d-pane.test.tsx` (new), in the split view,
  driving `ScenePlacementStore.get()` with invented `SceneAim` values (support in
  `porch-steps-scene-aim-test-support.ts`: `aimAtGround(planPoint)`, `aimAtSky(direction)`):
  - While armed the store holds a placement; under Select it holds none.
  - An aim at the ground beside the east side shows the snapped ghost in the plan, and the store's
    ghost is `flightGhostPrisms` of the same candidate, `snapped`.
  - An aim at the ground far from the porch shows both ghosts floating, the plan one at the aim's
    plan point; an aim at the sky gives prisms lifted above the ground and a floating plan ghost.
  - A plan pointer move shows the same candidate in the store's ghost.
  - Leaving the plan takes the plan pointer's ghost from both views (the scene handlers have no leave since 2026-12-22).
  - `onPlace` with a snapping aim adds the flight of that candidate with one command, says "Steps
    added", returns to Select, keeps the porch selected, and empties the store; one undo removes it.
  - `onPlace` with a floating aim shows "Steps go on an open side", adds nothing, and stays armed.
  - Two rounds of `onPlace` at one point of a side give two flights side by side.
  - No aim dispatches a command or changes the announcement.
  - When the selection leaves the porch while armed, as a click-to-select in the 3D pane with the
    orbit camera does, the tool is Select and the store holds no placement.
  - These tests set no camera mode. The bridge decides when the handlers are called (cycles 20 and
    21), so the session works the same for either camera.
- **Implementer.** `editor/elements/porch/use-porch-steps-session.ts` (the `scene` handlers through
  `flightAimFromScene` with `SNAP_PIXEL_TOLERANCE`), `porch-steps-ghost.ts` (the prisms),
  `porch-steps-tool.ts` (`placesInScene: true`).

### Cycle 27: "Add steps" arms in the 3D-only view with the ghost at the starting place, and a switch of view keeps it armed

- **Tests.**
  - `editor/elements/porch/porch-steps-in-the-3d-only-view.test.tsx` (new):
    - A pointer click on "Add steps" in the 3D-only view arms, dispatches nothing, and switches no
      view. The store's ghost is the snapped ghost at `startingFlightPlace(porch)`, and the scene
      pane shows and says `porchStepsReadyInSceneSentence("South steps 1")` as the notice. Enter or
      Space on "Add steps" does the same.
    - After a pointer arm the arrow keys and Enter work without another click. The arrow keys move
      the store's ghost, and each press says its sentence in the scene pane's status region, where
      the notice gives way to it. Enter adds the flight with "Steps added" spoken in the scene pane.
    - An `onAim` moves the store's ghost in silence and keeps the notice. A floating `onPlace` shows
      the refusal notice in the scene pane and stays armed.
    - Escape returns to Select with the store emptied.
    - The button is unavailable with its reason only when `startingFlightPlace` is undefined.
  - Retrofit `porch-steps-view-modes.test.tsx` in the same RED: "adds the flight at once with one
    command" becomes the arm, and "a switch to the 3D-only view while armed returns to Select"
    becomes "stays armed with the porch selected, with the starting ghost in the store and the
    notice in the scene pane". A switch back to the split view keeps it armed, and the next plan
    move shows the ghost at the pointer.
  - `editor/shell/hidden-plan-tool-disarmer.test.tsx` (new or the existing file): a tool that keeps
    the selection and does not place in the scene still returns to Select when the plan is hidden; a
    tool with `placesInScene` stays armed.
- **Implementer.** `editor/elements/porch/use-steps-placement.ts`, `use-arm-porch-tool.ts`,
  `use-porch-steps-session.ts` (one rule: armed with the plan hidden shows the starting ghost and
  the notice), `porch-tool-messages.ts`, `editor/shell/shell-providers.tsx`
  (`HiddenPlanToolDisarmer`), `editor/tools/use-armed-tool-keeps-selection.ts` or a sibling hook.

### Cycle 28: Nothing adds steps at a place the button chose

- **Tests.**
  - `editor/elements/porch/porch-steps-no-fallback.test.tsx` (new): in every view no press of "Add
    steps", by pointer or keyboard, dispatches a command; `canAdd` follows `startingFlightPlace`.
  - Move the ten calls of `withNewPorchSteps(porch)` without a place in
    `core/porch/new-porch-steps.test.ts` onto `startingFlightPlace`, keeping each expectation that
    still holds and recording the ones the new rule changes (the short-arm case). Change
    `porch-handles-inside-corners-test-support.ts` the same way.
  - Retrofit in the same RED the tests that render the list with no placement and rely on `onAdd`
    adding at once: `porch-inspector-add-remove-steps.test.tsx` (its `expectedNewFlight`), and the
    standalone cases of `porch-steps-list.test.tsx` and `porch-steps-props.test.ts`. The keyboard
    fallback is narrower already: while the placement is armed, a keyboard click that reaches
    "Add steps" adds nothing.
- **Implementer.** `editor/elements/porch/porch-steps-props.ts`. The BLUE step makes `at` required in
  `withNewPorchSteps` and removes `longestFreeOpenEdge` and `longestOpenEdgeWithRoom`, once no caller
  passes no place.

### Part 9: the owner's decision

### Cycle 29: In the 3D-only view the arrow keys move the ghost the way the camera sees it (decision 1 A)

- **Tests.**
  - `editor/plan/keyboard-candidate-view-relative.test.ts` (new): given the camera's forward
    direction in plan, ArrowUp steps along the plan axis nearest to it and ArrowRight along the plan
    axis nearest to its right; a forward of plan north gives today's directions; a tie between two
    axes goes to a stated one.
  - `bridge/react/scene-placement-view-forward.test.tsx` (new): the store reports the camera's
    forward direction in plan while a placement is held, in both camera modes, and again after the
    camera turns.
  - `editor/elements/porch/porch-steps-keyboard-in-the-3d-only-view.test.tsx` (new): with the
    camera looking plan south, ArrowRight moves the ghost plan west in the 3D-only view and plan
    east in the split view.
- **Implementer.** `editor/plan/keyboard-candidate.ts`, `bridge/scene-placement/scene-placement-store.ts`
  (a `viewForward` the canvas component sets), `bridge/react/scene-placement.tsx`,
  `editor/elements/porch/use-porch-steps-tool-keys.ts`.
- Under decision 1 B this cycle drops and nothing else changes.

## Journey, stories, and baselines

- **Journey** (a `test(e2e):` commit after cycle 14, extended after cycle 28):
  `e2e/tests/journeys/add-porch-steps-where-the-ghost-shows.spec.ts`. Draw a porch, select it, click
  "Add steps", move the mouse far from the porch and expect a floating `plan-tool-ghost`, move
  beside the east side and expect it snapped there, click, and hear "Steps added". Click "Add steps"
  again, move over the new flight and expect the ghost beside it, click, and count two east flights
  in the inspector ("East steps", "East steps 2"). Undo once and count one. Then from the keyboard:
  focus "Add steps", press Enter, press ArrowRight a few times, press Enter, hear "Steps added".
  Do the same with Space: focus "Add steps", press Space to arm, press ArrowRight, press Space to
  add, and expect Select and one new flight, so the journey shows on Chromium and Firefox that the
  release of Space does not arm the placement again. Headless WebKit does not render the editor
  shell, so the journey skips WebKit, as `draw-a-porch.spec.ts` does. Then arm again and press Escape:
  nothing added. After cycle 28 add the 3D-only leg, which needs no
  GPU: switch to the 3D-only view, focus "Add steps", press Enter, read the notice of
  `porchStepsReadyInSceneSentence` in the scene pane, press Enter, hear "Steps added", and count the
  flights. Add the journey to
  `e2e/journey-coverage.json`. Run it on its own port after a fresh `pnpm build`, then the whole
  `e2e/tests` tree.
- **Live 3D placement** (a `test(e2e):` commit after cycle 28):
  `e2e/tests/scene-place-porch-steps.spec.ts`, in the GPU project that takes `scene-*.spec.ts`, and
  self-skipping without WebGPU as `scene-selection.spec.ts` does. In the split view, draw a room and
  a porch, select the porch, choose Drafting, and click "Add steps".
  - _Orbit._ Move the mouse beside an open side in the plan and expect the settled 3D frame to
    differ from the frame before (the 3D ghost shows with the orbit camera). Sweep the mouse over a
    grid of points on the 3D canvas and expect the plan's ghost not to move. Click the 3D canvas
    on the ground away from the porch, and expect no "Steps added" and no new flight in the
    inspector.
  - _Walk._ With a stand-in for the pointer lock, select the porch, press "Walk", and click "Add
    steps". A click on the 3D canvas captures the pointer and adds nothing. Turn the head until the
    plan's ghost is snapped (the plan mirrors the 3D aim, which gives a DOM signal with no pixel
    baseline), click, and expect "Steps added", one more flight in the inspector, and the pointer
    still captured. Two more cases pin the arrow keys and Enter after the capture click, and a freed
    pointer that keeps the placement armed until Escape.
- **Stories.** `GhostOfAFlight` (cycle 6). `StepsGhostBesideAFlight` in
  `editor/plan/porch-plan-symbol.stories.tsx` (in the RED of cycle 8): the porch plan symbol with one
  placed east flight and the feedback layer with the snapped ghost beside it, so the faint look is
  judged next to a placed flight. The session host's story (cycle 7), `ScenePlacementLink` (cycle 23), and
  `SceneToolStatus` (cycle 24). Story baselines are made on CI; take them from the CI run.
  `StepsGhostBesideAFlight` was not built. `GhostOfAFlight` judges the faint plan look of a snapped
  and a floating ghost with the marks, and the `porch-steps-ghost` scene baseline judges the ghost
  beside a placed flight in 3D, so the story was dropped.
- **Scene baselines** (a `test(e2e):` commit after cycle 22): the two harness scenes of cycle 22,
  drawn by `SceneHarnessView` with a placement ghost group made from the core candidate of the
  fixture's porch at a fixed aim, in a fixed ghost color the app passes as it passes the drafting
  backdrop.
  - `porch-steps-ghost`: the porch fixture with its placed flight and a snapped ghost beside it on
    the same side. Baseline `scene-porch-steps-ghost-webgl.png`. It shows the see-through look next
    to a placed flight, the ghost reaching the ground, and no shadow under it.
  - `porch-steps-ghost-floating`: the same porch with a floating ghost over the lawn in front of it.
    Baseline `scene-porch-steps-ghost-floating-webgl.png`.
  - Two cases in `e2e/tests/scene-visual-regression.spec.ts`. Make the baselines the way the
    existing porch baselines were made. No existing baseline may change; if one does, stop.

## Review focus

1. **The click lands on the ghost.** The plan press, the 3D click in walk mode, and Enter add the
   flight of the candidate the session holds. Check that no path recomputes the place with a
   different tolerance or a stale porch, and that a 3D click adds the flight of the last aim
   the pane reported, which the press takes.
2. **One snap function.** `openEdgeAt` with the snap radius plus the run is called in one place,
   `flightCandidate`. The plan, the 3D pane, and the keyboard differ only in how they make the aim.
3. **Layers.** No Three.js type leaves the engine: `SceneAim` and `PlacementGhost` are plain core
   data. `engine/`, `bridge/`, `editor/plan/`, `editor/tools/`, and `editor/shell/` name no porch
   in the new code. The harness fixtures are the one exception.
4. **The ghost is not part of the scene.** It is never under the root, never picked or aimed at,
   casts no shadow, and does not move the camera framing. Its geometries are disposed.
5. **Silence.** No `show()` on a pointer move or a 3D aim; `moveGhost` only. A refusal notice
   survives the moves after it. In the split view one region speaks.
6. **Walk mode only (rulings 7 and 8).** `placementTakesPointer` is the one place that reads the
   camera mode for a placement, and the editor reads none. With the orbit camera a held placement
   changes no gesture of the pane: a drag orbits, a click selects as today, and no handler of the
   store is called. In walk mode every pointer capture request stays inside the canvas click, a
   press and release place only while the pointer is captured, a lost capture calls no handler, and
   an aim that moves the ghost does not make the pane aim again.
7. **Escape and the shell moves.** `useEscapeToSelect` runs once, in the shell. The order of the
   Escape ladder is unchanged in the plan and split views.
8. **Several flights on one edge.** Cycles 9 and 26 and the journey pin two and three flights on
   one side, from the plan and from the scene handlers.
9. **The keyboard guard.** The armed-control mark is generic, set only while the placement is
   armed, and the Enter of an unarmed "Add steps" still belongs to the button.
10. **The fallback is gone.** `withNewPorchSteps` has one signature and no caller relies on a place
    the button picks.
11. **The 3D-only view with the orbit camera.** Arming there shows the starting ghost and the
    notice, the keyboard moves and places it, and no sentence there tells the user to click the
    3D pane.

## Done when

- The ghost follows the pointer in the plan, and the center of the captured view in walk mode. It snaps to the free
  side a click would use within the snap radius plus the run, and floats elsewhere. The 3D pane
  shows it in both camera modes.
- A click in the plan, a click in the 3D pane in walk mode, and Enter add the flight exactly where
  the snapped ghost shows it, with the run, rise, and width the added flight gets, in one undo
  step, and return to Select. In walk mode a click places only while the pointer is captured.
- With the orbit camera the 3D pane takes no aim and no placing click, and every gesture it has
  today works while "Add steps" is armed.
- A side that holds a flight takes another beside it.
- "Add steps" works in the plan, split, and 3D-only views, by pointer and by keyboard, and is
  announced in each. Escape ends it in each.
- The 3D ghost is see-through, casts no shadow, and is never picked.
- The journey is in `e2e/journey-coverage.json`, the stories and the two scene baselines exist, and
  the full chain passes: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm
build`, `pnpm dup`, `pnpm rgb:audit`, and `pnpm green:proof` for each GREEN.

## ADR and spec needs

Two new ADRs, with the numbers the orchestrator assigned: **ADR-0292** and **ADR-0293**. They are
not written up front. They are written with the change, in the `docs:` commit named below, once
Part 8 is built, so they record what was built. Use no other ADR number. Proposed titles:

1. **ADR-0292:** "A tool aims and places in the 3D pane through one scene aim, one placement ghost,
   and a session hosted in the shell". It records `SceneAim` and `SceneView.aim` beside picking, the
   ghost group on the persistent scene and why it is depth-tested and unlit, the
   `ScenePlacementStore`, the rule that the pane takes the pointer for a placement only in walk mode
   and draws the ghost in every mode (rulings 7 and 8, `placementTakesPointer`, placing at the center of
   the captured view), `ToolEntry.useSession` and `placesInScene`, the tool status in the scene pane,
   and the move of the Escape rung to the shell. It relates to ADR-0283 (the host that absorbs the
   session, and the scene aim as an input of its vocabulary), ADR-0273, and ADR-0155.
2. **ADR-0293:** "Add steps previews its flight at the pointer, and the keyboard places it too". It
   records the seven rulings in the owner's words, the three readings, the candidate (snapped and
   floating), the reach, the float distance, the keyboard path, arming with the plan hidden, the
   owner's answer on the arrow keys (decision 1), and the end of the fallback. It amends ADR-0287:
   the sections "\"Add steps\" arms a second porch tool" and "The plan marks the open edges", and
   the paragraph "The tool needs the plan", which no longer holds. ADR-0287 gets a note that points
   to it.

The same `docs:` commit edits section 8 and section 9.4 of `docs/specs/2026-12-11-porch-views.md`
(the keyboard path, placing from the 3D pane in walk mode, the 3D-only view, and the fallback), as
the rule on spec edits asks. Run the `humanizer` skill on the ADRs and the spec edits. The body of #1714 still
says the keyboard adds steps at once and names no 3D placement; the orchestrator updates it to the
seven rulings.

## Follow-ups

- Marks of the free open sides in the 3D pane while armed. The plan has them; the 3D pane has only
  the snap. File an issue if the owner wants them.
- Capture the pointer at the click that arms a placement in the 3D-only view, which would save one
  click. File an issue.
- Place from the 3D pane on a touch screen in walk mode. A touch screen has no pointer capture, so
  it places from the plan or with the keyboard. File an issue.
- A check that a flight does not run into another arm or flight at an inside corner (#1678) also
  applies to the ghost: today the ghost may show a flight that #1678 would refuse.
- Other placing tools (Porch, Bay window, Chimney) can take the same scene aim once they have a
  session. Not planned here.

## Addendum of 2026-12-22: first-person placing at the center of the view

The owner gave two more rulings. Ruling 8, "Crosshair, now (Recommended)": in walk mode the pointer
stays captured, the mouse turns the head, the ghost sits where the center of the view aims and snaps
to the nearest porch side, W, A, S, and D walk, and a click places. It replaces ruling 6. Ruling 9,
"Camera-relative (Recommended)": the arrow keys of the 3D-only view follow the camera and work
together with W, A, S, and D.

### The walk contract

Orbit mode is unchanged. In walk mode, while a placement is held:

- Pointer free: no aim and no placing. A canvas click captures the pointer, as with no tool, and
  places nothing.
- Pointer captured: the pane aims through the center of the view when the gate opens and after each
  walk or turn. A primary press aims again, and its release calls `onPlace` with the last aim. A
  secondary button places nothing.

- Only a canvas click captures the pointer, never arming. A placement that starts under capture
  keeps it, and the pointer stays captured after a placing click.
- Escape frees the pointer and the placement stays armed with the ghost where it stood. The next
  Escape ends it. A lost capture calls no handler.
- The aim dot shows whenever the pane aims for a placement, whatever the aim guide says.
- The controls hint reads "Click to place" while captured and "Click to aim" while free (the hint
  mode `capturing`).
- The sentence of the 3D-only view is "South steps 1 ready. Arrow keys move them, Enter adds them.
  In Walk, the center dot aims them and a click adds them".
- `placementTakesPointer({ held, mode, locked })` is the gate. `usePointerLockedWithin(element)`
  (`bridge/react/use-pointer-locked-within.ts`) reads the capture.
- The aim at the opening of the gate depends on the boolean gate value only. An aim moves the
  ghost, which replaces the held placement, so an aim on that change would never stop.
- The scene handlers are `onAim` and `onPlace`.

### Cycles

Each was a `test:`, a `feat:` or `fix:`, and a `refactor:` commit, followed by the end-to-end and
document commits.

1. `usePointerLockedWithin`.
2. A walk click captures while a placement is held, and `walk-pointer-capture.ts` goes.
3. The gate opens only when held, walk, and captured.
4. The center aim, on the opening of the gate and on each eye move, in place of the pointer aim.
5. A primary press and release under capture places once.
6. The "Click to aim" hint and `placementHintMode`.
7. The shell shows the aim dot and drops the `crosshair` cursor.
8. The sentence of the 3D-only view.
9. The scene handlers lose `onLeave`.

## Not in this plan

Aiming or placing in the 3D pane with the orbit camera (ruling 7), moving a placed flight by a
handle, changing a flight's width or tread depth from the ghost, stairs with landings, hover
highlights in the 3D pane, and the tool contract migration of ADR-0283 (the steps tool moves with
the other porch tools).
