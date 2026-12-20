# Cut a Chimney Breast out of Its Room Implementation Plan (#1562, #1563)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution:** role-separated red, green, blue cycles run from the orchestrating session with `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads implementation source and the implementer never reads test source. Every cycle ends with a `refactor:` commit, empty when the review finds nothing. One pull request for both issues.

**Goal:** A chimney stack takes its footprint out of the rooms it overlaps on each floor it crosses. The room keeps its id and its wall-derived outlines; it gains a derived `cut` with the regions left over, its `area` becomes the clear area left over, its label moves off the stack when the stack covers the centroid, the plan and the SVG export draw the cut, and the 3D slab and ceiling stop at the stack (#1562 for core, plan, and export; #1563 for 3D). Nothing new is stored.

**Architecture:** A new pure polygon-difference helper in `core/geometry/` takes convex footprints out of a region with holes. `ElementKind` gains one optional member that names a node's room cut, and the chimney kind implements it. `assembleSceneGraph` derives the elements first, groups the cut footprints by floor, and passes them to `roomNodes`, which adds `cut` and the reduced `area` to the room nodes it overlaps. One core helper picks the label anchor. The editor, the SVG exporter, and the engine room builder read `cut` when it is there and fall back to today's fields when it is not.

**Tech Stack:** TypeScript, Vitest. `core/` for Tasks 1 to 9 and 12, `editor/` for Tasks 10 and 11, `engine/` for Tasks 13 to 16, `bridge/` and `app/` for Task 17, Playwright for Task 18.

**Spec:** `docs/specs/2026-12-18-cut-chimney-breast-from-room.md` (sections 2 to 9). Amended: `docs/specs/2026-12-04-roofs-and-porches.md` sections 8.2, 10, and 17.1 question 6; `docs/plans/2026-12-05-chimney-stacks-across-floors.md` decision 5. Decision record: ADR-0285. Prior rulings: ADR-0254 (one segment per crossed floor), ADR-0026 and ADR-0058 (rooms and hole rings), ADR-0150 (slab side-face inset), ADR-0257 and ADR-0262 (element kinds; the assembly names no kind), ADR-0225 (green proof).

Branch: `feat/cut-chimney-breast-from-room`, worktree `vernacular.wt/chimney-breast-cut`, based on `main` at e98dea8ab.

## Facts this plan rests on

Each was read on this branch at e98dea8ab.

- **Room nodes.** `RoomSceneNode` is declared in `core/scene/scene-graph.ts:68`. `roomNodesFromPlanGeometry(floor, geometry)` (`core/scene/scene-graph.ts:337`) builds them; `area` is the clear thickness-aware area minus hole footprints (`core/topology/rooms.ts`). Hole rings are stored counterclockwise like outlines; `drawRoom` reverses them before filling (`editor/plan/draw-plan.ts:647-649`).
- **Assembly order.** `assembleSceneGraph` (`core/scene/scene-graph-assembly.ts:64-96`) derives plan geometry, then rooms by floor, then openings (which read the rooms), and the element kinds last through `deriveElementsOfKinds(project, kindDerivers, { planGeometry })`. The element derivers read only `planGeometry`, so they can run before the rooms with no cycle.
- **Kinds.** `ElementKind<Node>` (`core/elements/element-kind.ts`, 59 lines) has `id`, `createNodeDeriver`, `planPrimitives`, `label`, and the hit and edit fields. `KindNodeDeriver` (`core/scene/scene-graph-assembly.ts:40-48`) carries only `id` and `derive`. The chimney kind is `core/scene/chimney-kind.ts` (19 lines).
- **Chimney nodes.** One `ChimneySceneNode` per segment (`core/scene/chimney-scene-node.ts:19-31`): `floorId`, four plan `corners` counterclockwise, and `bottom` and `top` in millimeters from that floor's finished floor. `crossedFloors` (`core/chimney/chimney-segments.ts`) gives no segment to a floor at an elevation already listed, nor to a floor above the stack's top.
- **Room memo.** `roomNodesFor` (`core/scene/scene-graph-deriver.ts:110-140`) caches on `floor.walls`, `geometry.rooms`, `floor.defaultCeilingHeight`, and `floor.id`. A stack move changes none of them, so the cache must also compare the floor's cut footprints.
- **Geometry.** `core/geometry/` has `subtractConvexPolygons`, `clipConvexPolygon`, `polygonArea` (signed, counterclockwise positive), `pointInPolygon`, `polygonCentroid`, `interiorPoint(outline, holes)`, `isDegeneratePolygon`, and `LENGTH_TOLERANCE_MM = 0.001` with `ROOM_RING_TOLERANCE_MM` equal to it (`core/geometry/tolerance.ts`). There is no general polygon difference with holes.
- **Area readers follow `node.area`.** `editor/plan/room-label.ts:27`, `editor/elements/room/room-editor.ts:20`, `core/export/svg/svg-plan-exporter.ts:335`, and `engine/scene-view/room-scene-node-equal.ts:21`.
- **Label anchors are `polygonCentroid(room.polygon)`** at `editor/plan/room-label.ts:28`, `editor/plan/label-layout.ts:204`, `editor/elements/room/room-editor.ts:21`, and `core/export/svg/svg-plan-exporter.ts:334`.
- **SVG.** `renderRooms` (`core/export/svg/svg-plan-exporter.ts:314`) writes one `<polygon>` per room with no holes. The file is 416 lines and already on the `lintExceptions` list or near its cap; check `eslint.config.js` before adding to it.
- **3D.** `buildSlabMesh` (`engine/scene/room-builder.ts:154`) caps `outerPolygon ?? clearPolygon` with `holes`, plus side faces from `slabSidePositions` with the 0.1 mm inset; `buildCeilingMesh` (`:185`) caps `clearPolygon` with `holes`; `buildRoomShell(node, materials)` (`:212`) is the only export. `roomSceneNodeEqual` (`engine/scene-view/room-scene-node-equal.ts:18-30`) compares polygons, holes, and area.
- **Hit priority.** `CHIMNEY_HIT_PRIORITY` (800) is above `ROOM_HIT_PRIORITY` (200), so a press on the stack already picks the stack. No room hit cycle is needed.
- **Harness.** `bridge/react/roof-harness-fixtures.ts` (261 lines) has the 6000 by 4000 mm room on floor `demo`, wall thickness 114, `stackAt(position)`, and the `chimney` scene with a stack at (3000, 2000). `HARNESS_GEOMETRY_SCENE_KEYS` and `HARNESS_ENVIRONMENT_STATES` live in `app/harness-environment.ts` (413 lines); the `image-textures-interior` state (`:325-333`) shows how a state names a geometry scene and a `cameraPose`. `e2e/tests/scene-visual-regression.spec.ts` captures with `captureShell(page, '&scene=<key>', '<name>-webgl.png')`.
- **Commands.** `addChimney`, `setChimney(chimneyId, changes)`, and `removeChimney(chimneyId)` in `core/commands/handlers/chimney-commands.ts`; `chimney-commands.test.ts` builds a `Dispatcher<Project>` with `registerChimneyCommands`.

## Global Constraints

- Layers: `core/` imports no React, no Three.js, and no DOM. Only `engine/` imports Three.js. Run `pnpm vitest run core tests/architecture` after each core GREEN.
- Put `$HOME/.nvm/versions/node/v22.22.3/bin` first on PATH for vitest and stryker.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `editor/plan/draw-plan.ts` (771 lines), `core/export/svg/svg-plan-exporter.ts` (416), and `app/harness-environment.ts` (413) are over 300 and carry exceptions: add new logic in new modules and keep each exception's `max` unchanged, or stop and report.
- A room that no stack cuts has no `cut` key. Every existing test, fixture, and baseline outside the chimney scenes must pass unchanged. A test that fails because it deep-equals a room node is a sign the field leaked onto an uncut room.
- No schema, migration, command, or stored-field change. `pnpm schema:check` passes unchanged at the end.
- No em-dashes in new text, US English, invented test buildings only.
- RED briefs retrofit sibling fixtures when a public surface changes (the `roomNodes` signature in Task 3, the `ElementKind` member in Task 3).

## Decisions this plan makes

1. **Types.** In `core/geometry/region-difference.ts`:
   ```ts
   export interface PlanRegion {
     readonly outline: readonly Point[] // counterclockwise
     readonly holes: readonly (readonly Point[])[] // clockwise
   }
   export function subtractFootprints(
     region: PlanRegion,
     footprints: readonly (readonly Point[])[],
   ): PlanRegion[]
   export function regionsArea(regions: readonly PlanRegion[]): number
   ```
   In `core/scene/scene-graph.ts`: `export interface RoomCut { readonly plan: readonly PlanRegion[]; readonly clear: readonly PlanRegion[]; readonly outer: readonly PlanRegion[] }` and `RoomSceneNode.cut?: RoomCut`. All three exported from `core/index.ts`.
2. **Difference method.** Edge classification, one footprint at a time: split every ring of the region and the footprint at their mutual crossings and collinear overlaps (within `LENGTH_TOLERANCE_MM`); keep a region edge whose midpoint is outside the footprint; keep a reversed footprint edge whose midpoint is strictly inside the region; of a coincident pair keep the region edge only when it runs opposite the footprint edge; link kept edges into rings; counterclockwise rings are outlines, clockwise rings are holes assigned to the smallest outline that contains them. Drop rings that `isDegeneratePolygon` rejects. The implementer may choose another method that passes the same tests; the method is not pinned by tests.
3. **Kind member.** `ElementKind<Node>` gains `readonly roomCut?: (node: Node) => RoomCutShape | undefined`, with `export interface RoomCutShape { readonly floorId: string; readonly footprint: readonly Point[] }` in `core/elements/element-kind.ts`. `KindNodeDeriver` gains `readonly roomCut?: (node: ElementSceneNode) => RoomCutShape | undefined`, copied by `createKindNodeDerivers`. The chimney kind returns `{ floorId: node.floorId, footprint: node.corners }` when `node.top > node.bottom`, else `undefined`, from a new `core/scene/chimney-room-cut.ts`.
4. **Assembly.** `assembleSceneGraph` derives `elements` before the rooms, collects the footprints of every node whose kind deriver has `roomCut`, groups them by `floorId`, and calls `derive.roomNodes(floor, geometry, footprintsOf(floor.id))`. `SceneNodeDerivations.roomNodes` becomes `(floor, geometry, footprints: readonly (readonly Point[])[]) => RoomSceneNode[]`. `roomNodesFromPlanGeometry(floor, geometry, footprints = [])` keeps its two-argument callers working.
5. **Per-room cut.** For each room and each footprint whose overlap with the room's `outerPolygon` region has positive area: `plan = subtractFootprints({outline: polygon, holes}, fp)`, `clear = subtractFootprints({outline: clearPolygon, holes}, fp)`, `outer = subtractFootprints({outline: outerPolygon ?? clearPolygon, holes}, fp)`, and `area = regionsArea(clear)`. A footprint that overlaps only the outer band (in the wall) still yields `cut` with `clear` equal to the uncut clear region and the area unchanged. Put this in a new `core/scene/room-cut.ts` with `export function cutRoomNode(room: RoomSceneNode, footprints: readonly (readonly Point[])[]): RoomSceneNode` returning the same object when nothing overlaps.
6. **Memo.** `roomNodesFor` also stores the floor's footprints and reuses the cache only when they are equal by value (same count, same points within exact equality). New footprints arrays from a fresh derivation with the same points must hit the cache.
7. **Label anchor.** `export function roomLabelAnchor(room: RoomSceneNode): Point` in `core/scene/room-label-anchor.ts`: `polygonCentroid(room.polygon)` unless `room.cut` is set and that point is in no `cut.clear` piece (outside the outline or inside a hole); then `interiorPoint(outline, holes)` of the `cut.clear` piece with the largest area; if `cut.clear` is empty, the centroid.
8. **Plan fill.** A cut room fills each `cut.plan` piece as its own sub-path set: outline as given, holes as given (already clockwise, so not reversed), one `fill()` per room under the nonzero rule. The selection stroke traces the same rings. New module `editor/plan/room-fill-rings.ts` with `export function roomFillRings(room: RoomSceneNode): readonly (readonly Point[])[]` returns the rings in drawing order (uncut: `polygon` then each hole reversed; cut: each piece's outline then its holes), and `drawRoom` traces whatever it returns.
9. **SVG.** New `core/export/svg/svg-room-shape.ts` with `export function svgRoomShape(room: RoomSceneNode, view: SvgView): string` returning `<polygon .../>` for an uncut room (byte-identical to today) or `<path d="..." fill-rule="evenodd" .../>` for a cut one. `renderRooms` calls it; `renderRoomLabel` anchors at `roomLabelAnchor(room)`.
10. **3D.** `buildSlabMesh` caps each `cut.outer` piece (outline plus its holes) and builds side faces for each piece's outline and holes with the existing 0.1 mm inset; `buildCeilingMesh` caps each `cut.clear` piece. Uncut rooms keep today's path. `roomSceneNodeEqual` compares `cut` by value.
11. **Harness.** New geometry scene `chimney-breasts` in a new `bridge/react/chimney-breast-harness-fixtures.ts`: the 6000 by 4000 room of the roof harness with no roof, one stack at (3000, 2000) and one flush against the inner face of the north wall at (3000, 3638) (610 by 610, so its north face is at y = 3943, the wall's inner face). New environment state `chimney-breasts-interior` naming that scene and an interior camera pose looking north from about (3000, 600) at eye height. If `app/harness-environment.ts` would pass its cap, put the pose and state entry in `app/harness-environment-chimney-breasts.ts` and spread it in.

## Review Focus

- `subtractFootprints` on coincident and near-coincident edges (the flush stack): no sliver ring, no zero-area hole, no duplicate vertex.
- The assembly must not create an import from `core/scene/scene-graph-assembly.ts` to the chimney kind (ADR-0262).
- The memo: a stack move must re-derive the rooms of every floor it crosses and only those; an opening edit must still reuse them.
- `area` equals `regionsArea(cut.clear)` exactly, so the label, the inspector, and the export agree.
- Uncut rooms: no `cut` key, byte-identical SVG, identical engine geometry.
- The slab hole on an upper floor is filled by the segment of the floor below (spec section 7); no gap at the floor line in the baseline.

## Tasks

Each task is one red, green, blue cycle unless it says otherwise. Steps for every task:

- [ ] **RED:** `/test-first` with the behavior, the test file, the public signature, and the cases listed. The test author reads only the signatures named here and `core/index.ts`.
- [ ] Run the test file. Expected: FAIL for the stated reason.
- [ ] Commit `test: <behavior>`.
- [ ] **GREEN:** `/implement` with the allowed files. The implementer does not read the test.
- [ ] Run `pnpm vitest run <layer> tests/architecture`. Expected: PASS.
- [ ] Commit `feat: <behavior>`.
- [ ] **BLUE:** `/clean-code-review` (Opus for over 25 product lines, Sonnet otherwise) while the main thread runs `pnpm green:proof --commit HEAD`; then `/refactor` or an empty marker `refactor: mark the <cycle> cycle blue`.

### #1562: core, plan, and export

#### Task 1: Take a footprint out of a plan region

- **Behavior:** A convex footprint taken out of a region leaves a hole when it is inside, a notch when it crosses the outline, and the region unchanged when it is disjoint; `regionsArea` sums outline areas minus hole areas.
- **Layer / issue:** core / #1562.
- **Test:** `core/geometry/region-difference.test.ts` (create).
- **Allowed files:** `core/geometry/region-difference.ts` (create), `core/geometry/index.ts` if it exists, `core/index.ts` (exports only).
- **Signature:** `subtractFootprints(region: PlanRegion, footprints: readonly (readonly Point[])[]): PlanRegion[]`, `regionsArea(regions: readonly PlanRegion[]): number`, `PlanRegion` (Decision 1).
- **Cases:** 6000 by 4000 rectangle minus a 610 square at its center: one piece, one clockwise hole, area 24,000,000 minus 372,100. A square straddling the top edge: one piece, no holes, a six-corner counterclockwise outline, area reduced by the overlap only. A disjoint square: the region back as given. Empty footprint list: the region back as given. Outline counterclockwise and holes clockwise in every result (check with `polygonArea`).
- **Expected RED failure:** no such module.

#### Task 2: Degenerate and splitting cuts

- **Behavior:** A footprint flush with an edge (within `LENGTH_TOLERANCE_MM`) leaves a notch with no sliver; a footprint that touches only along an edge from outside leaves the region unchanged; a footprint that crosses the region from side to side leaves two pieces; a footprint overlapping an existing hole merges with it into one hole; two overlapping footprints take out their union.
- **Layer / issue:** core / #1562.
- **Test:** `core/geometry/region-difference-edge-cases.test.ts` (create).
- **Allowed files:** `core/geometry/region-difference.ts`, and a private helper module beside it if the file nears 300 lines.
- **Signature:** as Task 1.
- **Cases:** flush at exactly the edge and at 0.0005 mm inside it: piece count 1, hole count 0, every outline vertex distinct by more than tolerance, area exact to 1e-6 relative. Touching from outside: unchanged. A 610-wide strip across a 2000-wide region: two pieces whose areas sum to the expected total. Hole merge: one hole with area of the union.
- **Expected RED failure:** assertion failures on the flush and split cases (Task 1 code may pass some cases already; the test author lists which must fail).

#### Task 3: A stack inside a room cuts a hole and reduces its area

- **Behavior:** On the chimney harness geometry (6000 by 4000 room, walls 114 thick, stack 610 by 610 at the center on the room's floor), the derived room node has `cut` with one `plan`, one `clear`, and one `outer` piece, each with one hole equal to the footprint, and `area` 22,500,896 (clear 22,872,996 minus 372,100). The room `id` is unchanged, and `polygon`, `clearPolygon`, `outerPolygon`, and `holes` are unchanged. A project with no stack yields room nodes with no `cut` key.
- **Layer / issue:** core / #1562 (criterion 1).
- **Test:** `core/scene/scene-graph-room-cut.test.ts` (create). Build the project with `createProject`, `createFloor`, `createWall`, and `createChimney`; derive with `deriveSceneGraph(project)` and with `createSceneGraphDeriver()(project)`, and assert both agree.
- **Allowed files:** `core/elements/element-kind.ts`, `core/scene/scene-graph-assembly.ts`, `core/scene/scene-graph.ts`, `core/scene/scene-graph-deriver.ts` (signature pass-through only; the memo change is Task 8), `core/scene/room-cut.ts` (create), `core/scene/chimney-room-cut.ts` (create), `core/scene/chimney-kind.ts`, `core/index.ts`. Retrofit: any test or fixture that builds a `SceneNodeDerivations` or calls `roomNodes` with two arguments (the RED brief greps for them first).
- **Signature:** `deriveSceneGraph(project).rooms[i].cut?: RoomCut`, `RoomCut` and `PlanRegion` from `core/index.ts`; `ElementKind.roomCut?`, `RoomCutShape` (Decision 3).
- **Expected RED failure:** `cut` is undefined; area is 22,872,996.

#### Task 4: A stack across a wall notches the room, and the room stays one room

- **Behavior:** A stack centered on the north wall's centerline at (3000, 4000) notches `plan`, `clear`, and `outer` (no holes), the room keeps its id, and `area` is 22,721,716. A stack flush against the inner face at (3000, 3638) leaves `clear` with a notch and no sliver, `plan` and `outer` with a hole, and `area` 22,500,896. A stack wholly in the wall band outside the clear outline (for example centered at (3000, 4300) when the exterior face is at 4057) gives `area` unchanged.
- **Layer / issue:** core / #1562 (criterion 2).
- **Test:** `core/scene/scene-graph-room-cut-walls.test.ts` (create).
- **Allowed files:** `core/scene/room-cut.ts`.
- **Signature:** as Task 3.
- **Expected RED failure:** depends on Task 3; the test author confirms at least the flush case or the band case fails (wrong hole count or area). If all pass at once, keep the `test:` commit as a pin, skip GREEN, and close with the BLUE marker; `pnpm rgb:audit` pools a RED commit into the next GREEN commit.

#### Task 5: A stack that divides a room leaves one room in two pieces

- **Behavior:** In a narrow room (1000 wide clear) a 1200-wide stack across its width gives one room node with two `clear` pieces, two `plan` pieces, and `area` equal to their sum; the room id is unchanged and no second room node appears.
- **Layer / issue:** core / #1562 (ADR-0285 ruling on splits).
- **Test:** `core/scene/scene-graph-room-cut-walls.test.ts` (add a `describe`).
- **Allowed files:** `core/scene/room-cut.ts`.
- **Signature:** as Task 3.
- **Expected RED failure:** as Task 4 (may already pass; then it is a pin).

#### Task 6: Each floor the stack crosses is cut the same way

- **Behavior:** A stack based on the ground floor of a three-floor test house (elevations 0, 3000, 6000; same walls on each) cuts the same room on all three floors with equal `cut` and `area`. A fourth floor sharing elevation 3000 has no cut. A floor above the stack's top has no cut. A segment with `top <= bottom` cuts nothing.
- **Layer / issue:** core / #1562 (criterion 6).
- **Test:** `core/scene/scene-graph-room-cut-floors.test.ts` (create).
- **Allowed files:** `core/scene/chimney-room-cut.ts`, `core/scene/scene-graph-assembly.ts`.
- **Signature:** as Task 3.
- **Expected RED failure:** the zero-height case, if Task 3 did not guard it; otherwise a pin.

#### Task 7: Moving, resizing, or removing a stack restores the room in one undo step

- **Behavior:** Through a `Dispatcher<Project>` with `registerChimneyCommands`: after `addChimney` the area drops; `setChimney(id, { position })` to a point outside the room restores the full area and drops `cut`; `undo()` brings the cut back; `removeChimney(id)` then `undo()` restores the cut; `setChimney(id, { width })` changes the area by the footprint change.
- **Layer / issue:** core / #1562 (criterion 3).
- **Test:** `core/scene/scene-graph-room-cut-undo.test.ts` (create).
- **Allowed files:** none expected (a pin of the derived behavior). If it fails, `core/scene/room-cut.ts` only.
- **Signature:** `addChimney`, `setChimney`, `removeChimney`, `Dispatcher`, `deriveSceneGraph`.
- **Expected RED failure:** none expected; a pin as in Task 4. Keep it in the plan because the issue asks for it.

#### Task 8: The memoized deriver re-derives the rooms when a stack moves (pins that already hold)

- **Behavior:** With one `createSceneGraphDeriver()` instance: moving a stack changes the cut rooms of each crossed floor; an opening edit with the stack in place returns the same room node objects (`toBe`); re-deriving an unchanged project returns the same room node objects.
- **Layer / issue:** core / #1562.
- **Test:** `core/scene/scene-graph-room-cut-memo.test.ts` (create).
- **Allowed files:** `core/scene/scene-graph-deriver.ts`.
- **Signature:** `createSceneGraphDeriver(kinds?)`.
- **Expected RED failure:** none. The memo already re-derives the cut rooms when a stack moves, so these tests are pins that pass on their first run. Keep the `test:` commit as a pin, skip GREEN, and close with the BLUE marker (`pnpm rgb:audit` pools a RED commit into the next GREEN commit). Cases, one warm deriver each: adding a stack cuts the room on each crossed floor; moving it within the room changes `cut` while `area` stays equal; resizing and turning it equal the pure graph; a new base floor restores the old base floor's room and cuts the new one's; removing it gives the full area and no `cut` key; a wall edit with the stack in place equals the pure graph and the other floors' rooms keep identity; a record edit renames the cut room and keeps an equal `cut`; the same room objects after an opening edit, after `{ ...project }`, and with the same stacks in new objects; a room no stack overlaps keeps its object when a stack in another room moves.

#### Task 9: The label anchor moves off a stack that covers the centroid

- **Behavior:** `roomLabelAnchor` returns `polygonCentroid(room.polygon)` for an uncut room and for a cut room whose centroid is still in `cut.clear`; for the center-stack room it returns a point inside `cut.clear[0]` and outside the hole; for a split room it lies in the larger piece.
- **Layer / issue:** core / #1562.
- **Test:** `core/scene/room-label-anchor.test.ts` (create). Build nodes with `sceneNode<RoomSceneNode>` from `core/scene/scene-node-test-support`.
- **Allowed files:** `core/scene/room-label-anchor.ts` (create), `core/index.ts`.
- **Signature:** `roomLabelAnchor(room: RoomSceneNode): Point`.
- **Expected RED failure:** no such module.

#### Task 10: The plan fills a cut room around the stack

- **Behavior:** `roomFillRings` returns `[polygon, ...holes reversed]` for an uncut room and, for a cut room, each `cut.plan` piece's outline followed by its holes as given. `drawPlan` with a recording context traces those rings for the room fill, the selection stroke, and the hover outline. A room that a stack covers whole (`cut.plan` is `[]`) traces no ring for any of the three.
- **Layer / issue:** editor / #1562.
- **Test:** `editor/plan/room-fill-rings.test.ts` (create) and one case in `editor/plan/draw-plan-room-cut.test.ts` (create) with `recordingContext()` and `rectangleRoom` from `editor/plan/draw-plan-test-fixtures.ts`.
- **Allowed files:** `editor/plan/room-fill-rings.ts` (create), `editor/plan/draw-plan.ts` (`drawRoom` and `strokeHoverRing` only, no net growth past its exception). The hover outline at `draw-plan.ts:282` strokes `room.polygon` today; it follows `cut.plan` instead.
- **Signature:** `roomFillRings(room: RoomSceneNode): readonly (readonly Point[])[]`; `drawPlan(ctx, options)`.
- **Expected RED failure:** no such module; the recorded path has one ring.

#### Task 11: The plan label, label layout, and room editor use the new anchor

- **Behavior:** For the center-stack room, `roomLabelContent(room, options).anchor`, the anchor `layoutRoomLabels` places, and `roomEditor.anchor(room)` all equal `roomLabelAnchor(room)`; the label text shows the cut area. Uncut rooms keep the centroid.
- **Layer / issue:** editor / #1562 (criterion 1, the readout).
- **Test:** `editor/plan/room-label-cut.test.ts` (create) and `editor/elements/room/room-editor-cut.test.ts` (create).
- **Allowed files:** `editor/plan/room-label.ts`, `editor/plan/label-layout.ts`, `editor/elements/room/room-editor.ts`.
- **Signature:** `roomLabelContent(room, options)`, `layoutRoomLabels(...)` (as exported today), `roomEditor.anchor`.
- **Expected RED failure:** the anchor is the centroid, inside the stack.

#### Task 12: The SVG export writes a cut room as an even-odd path

- **Behavior:** `svgRoomShape` returns today's `<polygon>` markup for an uncut room and a `<path ... fill-rule="evenodd">` whose `d` has one closed subpath per ring of `cut.plan` for a cut room; `SvgPlanExporter` output for the center-stack project contains that path, the cut area in the label, and the label at `roomLabelAnchor`. An uncut project exports byte-identical to `main`. A room that a stack covers whole (`cut.plan` is `[]`) writes no `<path d="">`.
- **Layer / issue:** core / #1562.
- **Test:** `core/export/svg/svg-room-shape.test.ts` (create) and `core/export/svg/svg-plan-exporter-room-cut.test.ts` (create).
- **Allowed files:** `core/export/svg/svg-room-shape.ts` (create), `core/export/svg/svg-plan-exporter.ts` (call sites only; keep its line exception).
- **Signature:** `svgRoomShape(room: RoomSceneNode, view: SvgView): string`; `new SvgPlanExporter().export(...)` as today.
- **Expected RED failure:** no such module; the export has a `<polygon>` and the centroid anchor.

After Task 12: run `pnpm schema:check` and the codec round-trip tests (criterion 5). Expected: unchanged and passing. No commit unless something changed.

### #1563: 3D floor and ceiling

#### Task 13: The floor slab has no top cap under the stack

- **Behavior:** `buildRoomShell` on a cut room (center stack) gives a slab whose top-cap triangles cover no point inside the footprint (sample the footprint center and four points 50 mm in from its corners) and cover a point just outside it; the top-cap area equals `regionsArea(cut.outer)` within 1 mm². A room that a stack covers whole (`cut.outer` is `[]`) gets no slab geometry and does not throw.
- **Layer / issue:** engine / #1563 (criterion 4).
- **Test:** `engine/scene/room-builder-room-cut.test.ts` (create), using `readPositions`, `materialGroups` from `engine/testing` and the slab finder pattern of `room-builder-side-faces.test.ts`.
- **Allowed files:** `engine/scene/room-builder.ts`, and `engine/scene/room-cut-caps.ts` (create) if the builder nears 300 lines.
- **Signature:** `buildRoomShell(node: RoomSceneNode, materials: MaterialProvider): THREE.Group`.
- **Expected RED failure:** the top cap covers the footprint center.
- **Ruling:** the bottom (base) cap has the same opening as the top cap, because the masonry passes through the floor; the side faces stay on the uncut outline until Task 15.

#### Task 14: The ceiling has no cap under a stack that goes through it

- **Ruling (2026-12-19, replaces `cut.clear` for the ceiling in decisions 1, 5, and 10):** a stack opens the ceiling of a room only when its top on that floor is above that room's ceiling height, the room's override included. A top equal to the ceiling keeps it whole. `RoomCut.ceiling: readonly PlanRegion[]` is on every cut room: the clear region less the footprints of those stacks only, or the whole clear region when there are none. `RoomCutShape` carries `top`, and the room memo of decision 6 compares the tops with the footprints. The area, the plan, the label, and the floor keep the full cut.
- **Ruling (2026-12-19):** every segment of a stack with height has a bottom face that faces down, lying the ADR-0150 inset (`SLAB_SIDE_FACE_INSET_MM`, shared from `engine/scene/geometry-utils.ts`) above the segment's base so that a ceiling at the same height wins. The node carries no flag for it.
- **Behavior:** The ceiling mesh of the same cut room, whose stack ends above the ceiling, covers no point of the footprint and its area equals `regionsArea(cut.ceiling)` within 1 mm²; a stack that ends at or below the ceiling leaves the ceiling whole while the slab stays cut; an open-to-sky cut room still has no ceiling. A room that a stack through its ceiling covers whole (`cut.ceiling` is `[]`) gets no ceiling geometry and does not throw, and so does a closet whose `clear` and `ceiling` are `[]` while `outer` and `plan` are still present (a 490 mm stack in a 486 mm clear closet).
- **Layer / issue:** engine / #1563 (criterion 4).
- **Test:** `engine/scene/room-builder-room-cut.test.ts` (add a `describe`).
- **Allowed files:** as Task 13.
- **Signature:** as Task 13.
- **Expected RED failure:** the ceiling covers the footprint center.

#### Task 15: A notched or divided slab gets side faces on every piece

- **Behavior:** For the stack across the north wall, the slab side faces run along the notch (one face pair per notch edge, inset 0.1 mm, facing out of the slab); for the center stack, side faces line the hole facing into it; for a divided room, each piece has its own closed set of side faces.
- **Layer / issue:** engine / #1563.
- **Test:** `engine/scene/room-builder-room-cut-sides.test.ts` (create).
- **Allowed files:** `engine/scene/room-builder.ts`, `engine/scene/room-cut-caps.ts`.
- **Signature:** as Task 13.
- **Expected RED failure:** side faces follow the uncut outline.

#### Task 16: The live view rebuilds a room when its cut changes

- **Behavior:** `roomSceneNodeEqual` is false for two nodes equal in every field but `cut` (one without, one with; or two different cuts) and true for two nodes with equal cuts built separately.
- **Layer / issue:** engine / #1563.
- **Test:** `engine/scene-view/room-scene-node-equal.test.ts` (add cases).
- **Allowed files:** `engine/scene-view/room-scene-node-equal.ts`.
- **Signature:** `roomSceneNodeEqual(a: RoomSceneNode, b: RoomSceneNode): boolean`.
- **Expected RED failure:** a moved stack with the same area compares equal. (Build the two cuts so the areas match, for example the same stack moved within the room.)

#### Task 17: A harness scene with a center stack and a flush stack

- **Behavior:** `HARNESS_FIXTURES['chimney-breasts']` derives a scene graph with one room whose `cut.clear` has one piece with one hole and a north notch; `HARNESS_GEOMETRY_SCENE_KEYS` lists `chimney-breasts`; `HARNESS_ENVIRONMENT_STATES.get('chimney-breasts-interior')` names that scene and an interior camera pose inside the room's clear outline, looking north.
- **Layer / issue:** bridge and app / #1563.
- **Test:** `bridge/react/chimney-breast-harness-fixtures.test.ts` (create) and `app/harness-environment-chimney-breasts.test.ts` (create).
- **Allowed files:** `bridge/react/chimney-breast-harness-fixtures.ts` (create), `bridge/react/harness-fixtures.ts` (spread only), `app/harness-environment.ts` (key list and spread only), `app/harness-environment-chimney-breasts.ts` (create).
- **Signature:** `HARNESS_FIXTURES`, `HarnessScene`, `HARNESS_GEOMETRY_SCENE_KEYS`, `HARNESS_ENVIRONMENT_STATES`.
- **Expected RED failure:** unknown scene key.

#### Task 18: Scene baselines for the cut (e2e, its own commits)

- [ ] Add captures to `e2e/tests/scene-visual-regression.spec.ts`: `captureShell(page, '&scene=chimney-breasts', 'scene-chimney-breasts-webgl.png')` and `captureShell(page, '&scene=chimney-breasts-interior', 'scene-chimney-breasts-interior-webgl.png')`.
- [ ] `pnpm build`, then run the spec on its own port with `--update-snapshots=all` for the new darwin baselines; view each PNG and check: no floor or ceiling finish under either stack, no gap at the floor line, no z-fighting on the wall face behind the flush stack.
- [ ] Re-run the existing `chimney` and `chimney-roof` captures. The center stack now cuts the slab and ceiling, so these may change; refresh them only after viewing the diff.
- [ ] Commit `test(e2e): capture a chimney breast cut out of its room`.
- [ ] The linux baselines come from the `refresh-scene-baselines.yml` dispatch on the PR branch (the owner or the landing session runs it); commit as `test(e2e): add the Linux baselines for the chimney breast scenes`.
- [ ] Full chain: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, `pnpm schema:check`, `pnpm rgb:audit`.

## Follow-ups

- The SVG export writes no holes for uncut rooms with hole rings (ADR-0058 rooms): a pre-existing gap; file an issue (`1.0`).
- A press inside the stack still picks the stack; a marquee that starts inside a stack is not specified (spec section 10).
- A fireplace kind implements `roomCut` when it lands.
- The snap lane (#1654, #1655) must not read `cut`; snaps use wall faces only.
