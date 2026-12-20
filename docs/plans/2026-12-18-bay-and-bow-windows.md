# Plan: bay and bow windows (#790, sub-issues #1543 to #1550)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request for each part below.

Spec: `docs/specs/2026-12-18-bay-and-bow-windows.md`. Decision record: ADR-0280. Do not start a part before the owner has approved the design (#1542), and re-read section 16 of the spec first: an owner decision that differs from the recommendation changes the cycles named under "Owner decisions" below.

## Goal

A user can place a canted bay, a box bay, a bow window, an oriel, and a garden window, with the pointer or the keyboard. The room behind a bay grows into it and the area counts it. The plan, the SVG export, and the 3D view show the bay with clean joints and no gap in the wall. A bay can be selected, moved along its wall, changed in the inspector, and deleted, each in one undo step, and it survives a save and a reload.

## Facts this plan rests on

Each was read on `main` at e98dea8ab. Check any that a cycle depends on before the cycle starts.

- `Floor` (`core/model/types.ts`) has `walls`, `underlays`, `openings`, `dimensions`, `furniture`, and the optional `roofs`, `porches`, and `extensions`. `Opening` has `id`, `type`, `hostWallId`, `position` (mm from the wall start to the center), `width`, `height`, `sillHeight`, `orientation`, `entrance?`, `extensions?`. `WallSide` is `'positive' | 'negative'`, and `positive` is the left of the wall from start to end.
- `CURRENT_SCHEMA_VERSION` is 19 and `CURRENT_SCHEMA_REVISION` is 1 (`core/model/factories.ts`). A new optional field is a revision, not a version (ADR-0178, `schema/README.md`). The last revision commit changed `core/format/generated/current-schema-validator.js`, `tolerant-schema-validator.js`, `core/model/factories.ts`, the model file, `schema/19/revision-1/vernacular.schema.json`, and `schema/README.md`.
- `core/model/known-keys.json` lists the known keys of each type. `core/format/codec/graft.ts` and `core/repairs/known-walk.ts` read it, and `core/commands/extensions-survive.test.ts` checks it.
- `core/elements/project-slices.ts` has `mapFloors`, `mapFloorLists`, `mapIds`, `withoutIds`. `FloorListKey` is every key of `Floor` whose items have an `id`, so `bays` joins it by type alone once the field exists (an optional list may need the same handling `roofs` and `porches` got).
- An element kind (`core/elements/element-kind.ts`) has `id`, `createNodeDeriver()`, `planPrimitives(node, context)`, `label`, the hit fields (`hitPriority`, `bounds`, `hitTest`, `crossesRect`), and the edit fields `remove?` and `translate?` (`core/elements/element-edit.ts`). `core/elements/builtin-kinds.ts` lists the kinds in order: wall, room, opening, dimension, stair, furniture, underlay, chimney, roof, porch.
- The shared remove and translate commands are in `core/commands/handlers/element-commands.ts` (ADR-0263), with tests `element-remove-command.test.ts`, `element-remove-parity.test.ts`, and `element-translate-command.test.ts`.
- `core/scene/wall-edit.ts` removes the openings of a removed wall inside `withoutWalls`. That is the only host cascade today.
- Wall commands are `floor/add-wall`, `floor/move-wall-endpoint`, and `floor/set-wall-thickness` (`core/commands/handlers/wall-commands.ts`). No command splits a wall.
- `core/commands/handlers/opening-commands.ts` checks no fit and no overlap. The editor does: `placementWouldOverlap` (`editor/plan/place-opening.ts`), and `openingWouldOverlap`, `clampOpeningMove`, `clampOpeningWidth`, and `clampOpeningResizeJamb` (`core/model/opening-overlap.ts`), called from `editor/plan/use-opening-editing.ts` and the opening inspector. `clampedOpeningPlacement` (`core/topology/openings.ts`) clamps in derivation.
- `buildWallGraph` and `buildWallGraphWithCoverage` (`core/topology/wall-graph.ts`) take walls with `id`, `start`, `end`. Three callers: `deriveWallNetwork` (`core/topology/wall-network.ts`), `buildFloorWallGraph` (`engine/scene/wall-scene-helpers.ts`), and the wall resolver of `editor/plan/draw-plan.ts` (near `wallFootprints(graph, thicknessByEdge)`).
- `deriveWallNetwork(walls: NetworkWall[], registries)` gives the graph, the fans, the mitered footprints, the junction fills, the face records, and the rooms. `deriveFloorPlanGeometry(floor, inputs)` (`core/topology/floor-plan-geometry.ts`) wraps it and matches openings to walls by `hostWallId`. `FloorPlanGeometry.setAside` can carry more lists (`unboundRecordIds` is one).
- `core/topology/room-records.ts`: a record with no anchor and no face side binds by its exact wall set (`exactWallSetScore`); any other record binds by the share of its faces the room bears, with its anchor.
- A wall node id is `wall:` plus the wall id (`WALL_NODE_PREFIX` in `core/scene/scene-graph.ts`), and its `element` is `{ kind: 'wall', id }`. `rawWallId` is in `core/scene/wall-id.ts`. The prefix is also cut by hand in `editor/plan/use-opening-resizing.ts`, `editor/plan/place-opening.ts`, `engine/scene/wall-builder.ts`, `engine/scene/wall-scene-helpers.ts`, `core/scene/exterior-walls.ts`, `core/scene/walk-collision.ts`, and `strippedWallId` in `editor/plan/draw-plan.ts`. An opening node matches its wall when `hostWallId` equals the node id without the prefix.
- The plan hit test (`editor/plan/plan-hit-test.ts`), the marquee (`editor/plan/marquee.ts`), and 3D picking (`engine/scene-view/per-node-builder.ts`, `engine/scene-view/wall-element-builder.ts`) return `node.element`. None builds a reference from the list a node sits in.
- Every place that takes a wall node or an opening and looks for a stored wall skips a miss: `core/scene/opening-hosts.ts`, `core/topology/floor-plan-geometry.ts`, `editor/plan/use-opening-editing.ts`, `editor/plan/use-opening-resizing.ts`, `editor/plan/place-opening.ts`, `editor/plan/selected-wall.ts`, `editor/paint/entity-surface.ts`, `core/clipboard/clipboard.ts`, `core/porch/porch-attachment.ts`. None throws.
- The SVG export (`core/export/svg/svg-plan-exporter.ts`) draws wall strokes from the wall nodes with gaps at openings (`wallStrokeLines`, `wallOpeningGaps`), draws openings with `renderOpening`, and draws element kinds through their plan primitives. `core/export/svg/svg-view.ts` takes bounds from walls, rooms, openings, and primitives.
- The 3D floor slab uses `outerPolygon ?? clearPolygon` and the ceiling uses `clearPolygon` (`engine/scene/room-builder.ts`). Wall face paint keys are `wall-face|<wall id>|<side>` (`core/model/paint.ts`), and `core/paint/paintable-surfaces.ts` lists faces of stored walls only.
- A tool is a `ToolEntry` (`editor/tools/tool-entry.ts`) on `ElementEditor.tool` (`editor/elements/element-editor.ts`). `editor/elements/chimney/` is the pattern: `chimney-tool.ts`, `use-chimney-tool.ts`, `use-chimney-tool-keys.ts`, `chimney-tool-messages.ts`, and the tests `chimney-tool-pointer.test.tsx`, `chimney-tool-ghost.test.tsx`, `chimney-tool-keyboard.test.tsx`, `chimney-tool-announce.test.tsx`. The Period section holds Fireplace (0, planned), Chimney (1), and Stairs (2).
- `editor/elements/porch/` is the pattern for an inspector with groups of fields. `editor/elements/builtin-editors.ts` lists the editors.
- Registries: `core/registries/roof-presets.ts` is the newest small registry. Window type ids include `double-hung-window`, `casement-window`, and `picture-window`. `core/registries/crank-window-element-types.ts` shows how a group of opening types is added in its own file.
- Stored angles are degrees (`rotation` in `core/model/types.ts`).
- ADR-0280 is the only decision record number this work holds. A part that needs another record asks for a number first.

## Global constraints

- Red, green, blue in every cycle: one `test:` commit with the failing tests, one `feat:` or `fix:` commit that touches no test file, then one `refactor:` commit, or `git commit --allow-empty -m "refactor: mark the <name> cycle blue"`. `test(e2e):`, `docs:`, and `build:` commits stand outside the cycle. A test that already passes is not a cycle: fold it into the RED commit of the cycle whose production change it guards.
- `core/` imports no React and no Three.js. `engine/` is the only importer of Three.js. Every change to the project goes through `dispatch(command)`, and a handler replaces whole top-level slices with new objects.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers (tests, stories, and registries are exempt). Bay defaults live in the registry, and rule limits are named constants.
- No shared operation names the bay kind. The id `bay` appears in `core/bay/`, `core/scene/bay-*.ts`, `core/commands/handlers/bay-*.ts`, `editor/elements/bay/`, the built-in lists, and tests. `tests/architecture/` guards this and must stay green.
- A floor with no bay does the same work as before. Each part that touches derivation keeps every existing room, area, plan, export, and scene test unchanged.
- Move shared code, do not copy it. `pnpm dup` runs with a threshold of zero.
- A RED test that adds a registered project command also adds the sample of the command to `core/commands/testing/project-command-samples.ts` and raises `REGISTERED_COMMAND_COUNT` in `core/commands/handlers/register-all-project-commands.test.ts`, in the same RED commit. The same holds for any registry or kind list with a sweep test or a count (`core/registries/element-types.test.ts` is one): search for the sweep before writing the test. Cycles 8, 9, 10, 11, 47, 55, and 56 are the ones this touches.
- Every new component `.tsx` has a co-located story or an entry with a reason in `scripts/story-coverage/uncovered-components.ts`.
- Test buildings are invented. The sample is one story 8000 by 6000 mm with walls 150 mm thick and a canted bay on its south wall: 2400 mm wide, 600 mm deep, 45 degrees.
- US English. No em-dashes. No internal shorthand. No other product names. Cite issues by number only.

## Decisions this plan makes

1. **File homes.** The record is `core/model/bay.ts`. Pure bay functions are in `core/bay/`. The kind, its node, its primitives, its hit test, and its edit fields are `core/scene/bay-*.ts`, as the chimney has them. Commands are `core/commands/handlers/bay-commands.ts` and `bay-command-handlers.ts`. The editor entry is `editor/elements/bay/`.
2. **The host fields.** `core/elements/element-host.ts` holds `ElementHostFields`: `hostOf?(project, id): ElementRef | undefined` and `withoutHosted?(project, removed: readonly ElementRef[]): Project`. `ElementKind` extends it.
3. **Ids.** A facet is `bay:<bay id>:facet:<n>` and its wall node is `wall:bay:<bay id>:facet:<n>`. A window is `bay:<bay id>:window:<n>`. Both nodes carry `element: { kind: 'bay', id: <bay id> }`.
4. **The open stretch.** The graph input wall and `WallSceneNode` gain `openStretches?: readonly { from: number; to: number; headHeight?: number }[]`, in mm from the wall start. `registerWallStretches` or the pass after it drops the edges of a wall whose midpoint lies inside one of its stretches.
5. **A facet stands for its host in room binding.** `NetworkWall` gains `hostWallId?`, and `exactWallSetScore` maps a facet to it.
6. **Tool.** Id `place-bay`, label "Bay window", cursor `crosshair`, chip in the Period section after Stairs. It has an `Options` component for the type and the preset.
7. **Order of parts.** A, B, C, D, E in a line. F and G both follow E and are independent of each other. H follows B and F. Each part is one branch from `main` and one pull request.

## Owner decisions

The spec lists eight in section 16. The cycles that change when the owner picks another option:

- Decision 1 (a bay stored another way): this plan does not apply; stop and redo it.
- Decision 2 (host relation elsewhere or later): cycles 1 and 2 move out, cycle 11 keeps its own cascade inside the wall removal, and cycle 33 changes.
- Decision 3 (windows for each facet, or ordinary openings on facets): cycles 4, 17, and 37 change, and so do the glazing fields of the record.
- Decision 4 (oriel as a type): cycles 52 and 54 become a registry entry and a rule on the type.
- Decision 5 (garden window as a bay type): cycles 55 to 58 are replaced by a fourth form in the bay registry.
- Decision 6 (a bay through several floors): the record of cycle 4 and the expansion of cycle 16 change; stop and redo this plan.
- Decision 7 (reference line): cycles 5, 16, and 18 change, and so do the stored values of the defaults.
- Decision 8 (a convert command now): add a part after part E.

## Part A: store a bay on its host wall (#1543)

Branch `feat/store-a-bay-window-on-its-host-wall`. Layer: core, plus the schema artifacts.

| #   | Behavior                                                                                                                     | RED test file                                     | Production files                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The shared remove command takes the openings of a removed wall through `withoutHosted` of the opening kind, in one undo step | `core/elements/element-host.test.ts`              | `core/elements/element-host.ts` (new), `core/elements/element-kind.ts`, `core/commands/handlers/element-commands.ts`, `core/scene/opening-edit.ts`, `core/scene/opening-kind.ts`, `core/scene/wall-edit.ts` |
| 2   | The opening kind reports its host wall through `hostOf`                                                                      | `core/scene/opening-host.test.ts`                 | `core/scene/opening-edit.ts`, `core/scene/opening-kind.ts`                                                                                                                                                  |
| 3   | The bay type registry holds `canted-bay` and `box-bay` with a form, defaults, and presets                                    | `core/registries/bay-types.test.ts`               | `core/registries/bay-types.ts` (new), `core/index.ts`                                                                                                                                                       |
| 4   | `createBay` builds a record on a wall from a type and a preset, with the glazing defaults                                    | `core/bay/create-bay.test.ts`                     | `core/model/bay.ts` (new), `core/model/types.ts` (`Floor.bays`), `core/bay/create-bay.ts` (new), `core/index.ts`                                                                                            |
| 5   | The facet corners of a canted bay and a box bay follow from the record and the host wall, on either side                     | `core/bay/bay-facets.test.ts`                     | `core/bay/bay-facets.ts` (new)                                                                                                                                                                              |
| 6   | Each size rule refuses with its own message: fits on the wall, least width and depth, facets close, angle range              | `core/bay/bay-rules.test.ts`                      | `core/bay/bay-rules.ts` (new), `core/bay/bay-messages.ts` (new)                                                                                                                                             |
| 7   | The span rules refuse a bay across an opening, across another bay, and across a junction with another wall                   | `core/bay/bay-span.test.ts`                       | `core/bay/bay-span.ts` (new), `core/bay/bay-rules.ts`                                                                                                                                                       |
| 8   | `floor/add-bay` adds a bay in one undo step and refuses what the rules refuse                                                | `core/commands/handlers/add-bay.test.ts`          | `core/commands/handlers/bay-commands.ts` (new), `bay-command-handlers.ts` (new), `register-all-project-commands.ts`, `core/elements/project-slices.ts`                                                      |
| 9   | `floor/set-bay` changes values and `floor/move-bay` slides the bay; moves of one drag collapse into one undo step            | `core/commands/handlers/set-and-move-bay.test.ts` | `core/commands/handlers/bay-commands.ts`, `bay-command-handlers.ts`                                                                                                                                         |
| 10  | `floor/set-bay-type` keeps host, place, width, depth, and glazing, and resets the angle or the facet count                   | `core/commands/handlers/set-bay-type.test.ts`     | `core/commands/handlers/bay-commands.ts`, `bay-command-handlers.ts`, `core/bay/convert-bay-type.ts` (new)                                                                                                   |
| 11  | The bay kind is registered; removing a bay leaves its wall, and removing the wall removes its bay in the same undo step      | `core/scene/bay-edit.test.ts`                     | `core/scene/bay-edit.ts` (new), `core/scene/bay-kind.ts` (new, derives no node yet), `core/elements/builtin-kinds.ts`                                                                                       |
| 12  | The opening overlap test and the three opening clamps treat the span of a bay as taken                                       | `core/model/opening-overlap-with-bays.test.ts`    | `core/model/opening-overlap.ts`, `core/bay/bay-span.ts`                                                                                                                                                     |
| 13  | Placing, moving, and resizing an opening in the editor stops at a bay                                                        | `editor/plan/place-opening-beside-a-bay.test.ts`  | `editor/plan/place-opening.ts`, `editor/plan/use-opening-editing.ts`, the opening inspector caller of the clamps (layer: editor)                                                                            |
| 14  | A plan file with a bay reads back the same, unknown keys on a bay survive, and the schema is revision 2 of version 19        | `core/format/bay-round-trip.test.ts`              | `core/model/known-keys.json`, `core/model/factories.ts` (revision 2), `schema/19/revision-2/vernacular.schema.json`, `core/format/generated/*`, `schema/README.md`                                          |

Notes:

- Cycle 1 is a change of structure for openings. `element-remove-command.test.ts` and `element-remove-parity.test.ts` must pass unchanged. The RED test registers a small invented hosted kind, so it fails before `withoutHosted` exists.
- Cycle 5 covers both sides and a host wall at an angle that is not a multiple of 90 degrees. Bow layout is part F.
- Cycle 14 ends with `pnpm schema:check`. A `docs:` commit adds the bay to section 4.1 of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` with the invariant that `hostWallId` names a wall of the same floor. ADR-0280 covers that edit.
- Done when: the four "Done when" lines of #1543 hold, and the full check chain is green.

## Part B: grow the room and its area into a bay (#1544)

Branch `feat/grow-the-room-into-a-bay`. Layers: core, then editor and engine for the two graph builders.

| #   | Behavior                                                                                                                                                         | RED test file                                             | Production files                                                                                          | Layer       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------- |
| 15  | The wall graph drops the edges of a wall inside one of its open stretches, and keeps the wall id on the pieces beside it                                         | `core/topology/wall-graph-open-stretches.test.ts`         | `core/topology/wall-graph.ts`, `core/topology/register-wall-stretches.ts`                                 | core        |
| 16  | `expandBays` gives the facet walls and the open stretch of each bay that fits, sets aside one that does not, and returns one shared empty result with no bays    | `core/bay/bay-expansion.test.ts`                          | `core/bay/bay-expansion.ts` (new)                                                                         | core        |
| 17  | Each facet long enough gets one centered window from the glazing rule, hosted on the facet; a short facet stays blank                                            | `core/bay/bay-windows.test.ts`                            | `core/bay/bay-windows.ts` (new), `core/bay/bay-expansion.ts`                                              | core        |
| 18  | The plan geometry of a floor with a bay has one room that includes the projection; its area gain matches the inner trapezoid; the end joints are mitered         | `core/topology/floor-plan-geometry-bays.test.ts`          | `core/topology/floor-plan-geometry.ts`, `core/topology/wall-network.ts`                                   | core        |
| 19  | A room record that binds by its exact wall set keeps its room after a bay is added, and the set-aside list names a bay that does not fit                         | `core/topology/room-records-bays.test.ts`                 | `core/topology/room-records.ts`, `core/topology/wall-network.ts`, `core/topology/floor-plan-geometry.ts`  | core        |
| 20  | The scene graph has a wall node for each facet and an opening node for each window, all with the element reference of the bay, and the host node has its stretch | `core/scene/scene-graph-bays.test.ts`                     | `core/scene/scene-graph.ts`, `core/scene/scene-graph-deriver.ts`, `core/scene/scene-graph-assembly.ts`    | core        |
| 21  | A change to the bays of a floor rebuilds its rooms; a floor with no bay derives the same nodes by the same count of network builds as before                     | `core/scene/scene-graph-bay-cache.test.ts`                | `core/scene/scene-graph-deriver.ts`                                                                       | core        |
| 22  | The plan draws no wall across the open stretch and miters the facets into the host wall                                                                          | `editor/plan/draw-plan-bay-walls.test.ts`                 | `editor/plan/draw-plan.ts` and its wall resolver                                                          | editor      |
| 23  | The 3D walls have no prism across the open stretch, a prism with a window void for each facet, and mitered end joints                                            | `engine/scene/wall-builder-bays.test.ts`                  | `engine/scene/wall-scene-helpers.ts`, `engine/scene/wall-builder.ts`                                      | engine      |
| 24  | Across the layers: plan joints and 3D joints of the sample bay agree, a hit on a facet returns the bay, and paint, copy, and walk collision accept a facet       | `tests/cross-layer/bay-in-the-plan-and-the-scene.test.ts` | Fixes where the test finds one; move the hand-cut `wall:` prefix to `core/scene/wall-id.ts` where touched | cross-layer |

Notes:

- Cycle 18 asserts the sample numbers of spec section 6.3: 2338 mm at the wall, 1138 mm at the front, 600 mm deep, about 1.04 square meters, within the tolerance of the kernel.
- Cycle 21 uses `wallNetworkBuildCount()` from `core/topology/wall-network.ts`.
- Cycle 24 may find nothing to fix. Its RED then has to fail for a real reason: assert the shared prefix helper is used by the touched files through the architecture test, or fold its assertions into cycles 22 and 23. Do not commit a passing test as a cycle.
- After this part the live 3D pane and the reference build show the sample bay with no gap. Check both by test, not by eye: add the sample bay to `tests/cross-layer/same-scene.test.ts`, which compares the full build (`engine/scene-view/framed-scene.ts`) with the incremental one (`engine/scene-view/framed-scene-reconciler.ts`).
- Done when: the four "Done when" lines of #1544 hold.

## Part C: draw a bay in the plan and the SVG export (#1545)

Branch `feat/draw-a-bay-window-in-the-plan`.

| #   | Behavior                                                                                                                             | RED test file                                    | Production files                                                    | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------- | ------ |
| 25  | The bay kind derives one node for each bay, with its outline, its span, its values, and whether it fits                              | `core/scene/bay-scene-node.test.ts`              | `core/scene/bay-scene-node.ts` (new), `core/scene/bay-kind.ts`      | core   |
| 26  | A bay is labeled "Bay window" with its number on the floor, and a bow "Bow window" once part F lands                                 | `core/scene/bay-label.test.ts`                   | `core/scene/bay-label.ts` (new), `core/scene/bay-kind.ts`           | core   |
| 27  | The plan primitives of a bay are two dashed head lines when it has a head height, and a dashed mark on the wall when it does not fit | `core/scene/bay-plan-primitives.test.ts`         | `core/scene/bay-plan-primitives.ts` (new), `core/scene/bay-kind.ts` | core   |
| 28  | The SVG wall strokes leave out the open stretch, and the facets, windows, and head lines are in the export                           | `core/export/svg/svg-plan-exporter-bays.test.ts` | `core/export/svg/svg-plan-exporter.ts`                              | core   |
| 29  | A selected bay highlights its facets, its windows, and its open stretch together                                                     | `editor/plan/draw-plan-bay-selection.test.ts`    | `editor/plan/draw-plan.ts`                                          | editor |

Then, outside the cycles: `editor/plan/bay-plan-symbol.stories.tsx` with a canted bay and a box bay in each theme (story baselines come from CI), and a bay in the SVG export sample that `e2e/tests/export-plan-svg.spec.ts` reads.

Done when: the three "Done when" lines of #1545 hold, and every existing plan story and export sample is unchanged.

## Part D: edit a placed bay (#1546)

Branch `feat/edit-a-placed-bay-window`.

| #   | Behavior                                                                                                   | RED test file                                        | Production files                                                                                        | Layer  |
| --- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------ |
| 30  | The bay kind has bounds, a hit on its open stretch, and a marquee test                                     | `core/scene/bay-hit.test.ts`                         | `core/scene/bay-hit.ts` (new), `core/scene/bay-kind.ts`                                                 | core   |
| 31  | The accessible overlay has one proxy for a bay and none for its facets and windows                         | `editor/plan/overlay-entities-parts.test.ts`         | `editor/plan/overlay-entities.ts`, `core/elements/element-scene-node.ts` (a helper that tells a part)   | editor |
| 32  | Translating a bay slides it along its host wall and stops at the wall ends, at openings, and at other bays | `core/scene/bay-edit-translate.test.ts`              | `core/scene/bay-edit.ts`, `core/bay/bay-span.ts`                                                        | core   |
| 33  | The shared translate command moves a host and does not also move an element whose `hostOf` names it        | `core/elements/element-host-translate.test.ts`       | `core/commands/handlers/element-commands.ts`, `core/elements/element-host.ts`, `core/scene/bay-edit.ts` | core   |
| 34  | The editor entry gives a bay its anchor, its move ghost, and a spoken size                                 | `editor/elements/bay/bay-editor.test.ts`             | `editor/elements/bay/bay-editor.ts` (new), `editor/elements/builtin-editors.ts`                         | editor |
| 35  | The inspector shows the type, width, depth, side angle, and front length, and a change updates the bay     | `editor/elements/bay/bay-inspector.test.tsx`         | `editor/elements/bay/bay-inspector.tsx` (new), `bay-size-fields.tsx` (new), `bay-inspector.stories.tsx` | editor |
| 36  | Typing a front length sets the side angle that gives it                                                    | `core/bay/bay-front-length.test.ts`                  | `core/bay/bay-front-length.ts` (new), `editor/elements/bay/bay-size-fields.tsx`                         | core   |
| 37  | The inspector shows the head height and the glazing fields, and the type choice converts the bay           | `editor/elements/bay/bay-inspector-glazing.test.tsx` | `editor/elements/bay/bay-glazing-fields.tsx` (new), `bay-inspector.tsx`                                 | editor |
| 38  | A value that a rule refuses leaves the bay as it was and shows the message of the rule                     | `editor/elements/bay/bay-inspector-refusal.test.tsx` | `editor/elements/bay/bay-inspector.tsx`                                                                 | editor |

Notes:

- Cycle 33 needs a kind with both `translate` and `hostOf`, which the bay is from cycle 32 on. Its test selects the wall and the bay and moves both.
- Drag and arrow-key moves use the shared selection move (`editor/plan/use-selection-move.ts`, `editor/plan/selection-key-actions.ts`). Add a test to cycle 34 for each. If either needs a change in shared code, that is its own cycle.
- Done when: the three "Done when" lines of #1546 hold.

## Part E: the Bay window tool (#1547)

Branch `feat/bay-window-tool`. Copy the shape of `editor/elements/chimney/`.

| #   | Behavior                                                                                                                                   | RED test file                                    | Production files                                                                           | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------ |
| 39  | Core builds the bay that a point places: the nearest wall, the outer side or the side of the point, the clamped place, or a reason why not | `core/bay/place-bay.test.ts`                     | `core/bay/place-bay.ts` (new)                                                              | core   |
| 40  | The Bay window entry is registered and its chip is in the Period section                                                                   | `editor/elements/bay/bay-tool.test.tsx`          | `editor/elements/bay/bay-tool.ts` (new), `bay-editor.ts`                                   | editor |
| 41  | The tool options choose the type and the preset, and keep the last choice for the session                                                  | `editor/elements/bay/bay-tool-options.test.tsx`  | `editor/elements/bay/bay-tool-options.tsx` (new, with a story), `bay-tool-choice.ts` (new) | editor |
| 42  | One press places the bay, selects it, and is one undo step                                                                                 | `editor/elements/bay/bay-tool-pointer.test.tsx`  | `editor/elements/bay/use-bay-tool.ts` (new)                                                | editor |
| 43  | A preview follows the pointer along the nearest wall, and shows as refused where a rule refuses the bay                                    | `editor/elements/bay/bay-tool-ghost.test.tsx`    | `editor/elements/bay/use-bay-tool.ts`                                                      | editor |
| 44  | The keyboard chooses a wall, moves the candidate along it, flips its side, places, and cancels                                             | `editor/elements/bay/bay-tool-keyboard.test.tsx` | `editor/elements/bay/use-bay-tool-keys.ts` (new)                                           | editor |
| 45  | The tool says "Bay window placed", and says the reason when a place is refused                                                             | `editor/elements/bay/bay-tool-announce.test.tsx` | `editor/elements/bay/bay-tool-messages.ts` (new)                                           | editor |
| 46  | Journey: place a bay and read the larger room area (`test(e2e):` commit)                                                                   | `e2e/tests/journeys/place-a-bay-window.spec.ts`  | `e2e/journey-coverage.json`                                                                | e2e    |

Done when: the three "Done when" lines of #1547 hold. `pnpm build` before the local journey run.

## Part F: bow windows (#1548)

Branch `feat/bow-windows`. Follows part E.

| #   | Behavior                                                                                                                                        | RED test file                                       | Production files                                                                    | Layer  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------- | ------ |
| 47  | The registry holds `bow-window` with presets of 4, 5, and 6 lights                                                                              | `core/registries/bay-types-bow.test.ts`             | `core/registries/bay-types.ts`                                                      | core   |
| 48  | The facets of a bow lie on the arc through its ends and its depth, at equal angles, for 3 and for 9 facets; the room area counts the projection | `core/bay/bay-facets-bow.test.ts`                   | `core/bay/bay-facets.ts`, `core/bay/bow-arc.ts` (new)                               | core   |
| 49  | The bow rules refuse a depth over half the width and a facet count outside 3 to 9, and a conversion to a bow sets the default count             | `core/bay/bay-rules-bow.test.ts`                    | `core/bay/bay-rules.ts`, `core/bay/convert-bay-type.ts`, `core/bay/bay-messages.ts` | core   |
| 50  | The inspector shows the facet count for a bow where a canted bay shows the angle                                                                | `editor/elements/bay/bay-inspector-bow.test.tsx`    | `editor/elements/bay/bay-size-fields.tsx`                                           | editor |
| 51  | The tool options offer the bow and its presets, and a bow reads back the same after a save and a reload                                         | `editor/elements/bay/bay-tool-options-bow.test.tsx` | `editor/elements/bay/bay-tool-options.tsx`, `bay-tool-choice.ts`                    | editor |

Then a bow in the plan stories and in the export sample. Done when: the four "Done when" lines of #1548 hold and every bay test and story is unchanged.

## Part G: oriel and garden windows (#1550)

Branch `feat/oriel-and-garden-windows`. Follows part E, independent of part F.

| #   | Behavior                                                                                                                  | RED test file                                               | Production files                                                                                                                                      | Layer        |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 52  | The oriel preset and the "on brackets" preset set the support, and an oriel on the lowest floor is refused                | `core/bay/bay-rules-support.test.ts`                        | `core/registries/bay-types.ts`, `core/bay/bay-rules.ts`, `core/bay/bay-messages.ts`                                                                   | core         |
| 53  | An oriel on an upper floor grows the room of that floor and leaves the floor below as it was                              | `core/scene/scene-graph-oriel.test.ts`                      | Expected none beyond cycle 52; fold into cycle 52 if it passes at RED                                                                                 | core         |
| 54  | The inspector has a support field, and the tool options offer the two presets                                             | `editor/elements/bay/bay-inspector-support.test.tsx`        | `editor/elements/bay/bay-inspector.tsx`, `bay-tool-options.tsx`                                                                                       | editor       |
| 55  | The element type registry holds `garden-window` with a default projection                                                 | `core/registries/garden-window-element-type.test.ts`        | `core/registries/garden-window-element-type.ts` (new), `core/registries/element-types.ts` (the type parameters and the registry version)              | core         |
| 56  | An opening can store a projection, a command sets it, and it reads back the same; the schema is revision 3 of version 19  | `core/commands/handlers/opening-projection.test.ts`         | `core/model/types.ts`, `core/commands/handlers/opening-commands.ts`, `core/model/known-keys.json`, `schema/19/revision-3/`, `core/format/generated/*` | core         |
| 57  | A garden window draws its box outside the wall in the plan and in the SVG export, and the room and its area do not change | `core/scene/opening-projection.test.ts`                     | `core/scene/scene-graph.ts` (the opening node), `editor/plan/draw-opening.ts`, `core/export/svg/svg-plan-exporter.ts`                                 | core, editor |
| 58  | The opening inspector shows the projection for a type that projects                                                       | `editor/elements/opening/opening-projection-field.test.tsx` | `editor/elements/opening/` (the inspector and a new field)                                                                                            | editor       |

Notes:

- Cycle 57 crosses two layers. Split it into a core cycle (the node and the export) and an editor cycle (the canvas symbol) if the review asks for it.
- The registry version of the element types rises in cycle 55. Check `core/migrations/registries/` for what a version rise needs.
- Then stories and export samples for an oriel and a garden window. A `docs:` commit adds `projection` to the format specification.
- Done when: the three "Done when" lines of #1550 hold.

## Part H: bays and bows in the 3D view (#1549)

Branch `feat/bay-and-bow-windows-in-the-3d-view`. Follows parts B and F.

| #   | Behavior                                                                                                                               | RED test file                                | Production files                                                                                                    | Layer        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------ |
| 59  | A bay with a head height has a band of host wall from the head to the top of the wall, for a canted bay and for bows of 3 and 9 facets | `engine/scene/wall-builder-bay-head.test.ts` | `engine/scene/wall-builder.ts`, `engine/scene/wall-opening-runs.ts`                                                 | engine       |
| 60  | An oriel has a soffit under its floor                                                                                                  | `engine/scene/bay-soffit-builder.test.ts`    | `engine/scene/bay-soffit-builder.ts` (new), `engine/scene-view/bay-element-builder.ts` (new), `builtin-builders.ts` | engine       |
| 61  | The faces of the facets are paintable surfaces under their facet ids, and paint on one shows in 3D                                     | `core/paint/paintable-surfaces-bays.test.ts` | `core/paint/paintable-surfaces.ts`, `editor/paint/entity-surface.ts`                                                | core, editor |
| 62  | The outer wall runs include the facets of a bay, so the near-wall fade treats them as outer walls                                      | `core/scene/exterior-walls-bays.test.ts`     | `core/scene/exterior-walls.ts`, `engine/scene/near-wall-transparency.ts` if the id forms differ                     | core         |
| 63  | Scene baselines for a harness state with a bay and a bow, on both platforms (`test(e2e):` commit)                                      | `e2e/tests/scene-bay-and-bow.spec.ts`        | The harness state registry in `app/`                                                                                | e2e          |

Notes:

- Any visual behavior added to the full build (`engine/scene-view/framed-scene.ts`) goes to the incremental one (`engine/scene-view/framed-scene-reconciler.ts`) in the same change, and `tests/cross-layer/same-scene.test.ts` covers it.
- Cycle 61 crosses two layers; split it if the review asks.
- Baselines: refresh darwin locally and linux through the CI refresh workflow.
- Done when: the three "Done when" lines of #1549 hold, and #380 can name its bay and bow node as ready.

## Review focus

- No stored wall is split or rewritten by a bay command. Only `floors[n].bays` changes.
- Handlers replace slices and never change a nested object in place.
- Every reader of wall nodes that this work touches accepts a facet, and none builds an element reference from the list.
- The three wall graph builders pass open stretches the same way. When #687 lands first, two of them are gone and the cycles shrink.
- The bay id appears in no shared operation.

## Gate for each part

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, then `pnpm rgb:audit`, `pnpm dup`, and `pnpm schema:check` for parts A and G. `pnpm green:proof --commit HEAD` runs from the orchestrating session during each BLUE review.

## Not in this plan

Each needs an issue when the design is approved, unless one exists.

- The roof over a bay (#1034, #1556).
- Brackets and corbels under an oriel in 3D, and the glazed box of a garden window in 3D.
- A window for each facet, a blank facet by choice, and paired windows in the front facet.
- Width and depth handles on the plan.
- A dashed outline of an oriel on the floor below.
- A porch edge that attaches to a facet.
- A convert command for bays drawn by hand.
- Bays with unequal sides, bays at a corner, turrets, curved glass (#80).
- A window seat and a lower ceiling in the bay.
- Choosing the starting type from the period of the project.
