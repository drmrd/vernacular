# A floor and ceiling finish for one room: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`, as `CLAUDE.md` describes.

**Goal:** one room can carry its own floor finish and its own ceiling finish. The finish of the
whole story stays as the default that every other room shows. The finish follows its room through
wall edits, saves with the document, and is applied or removed in one undo step. Issue #1560 stores
the finish (cycles 1 to 6, no change to what the user sees). Issue #1561 shows it and lets the user
choose it (cycles 7 to 14).

**Spec:** issues #1560 and #1561, the six acceptance items of the closed issue #1276, ADR-0056
(surface references, the paint map, the paint target of a selection), ADR-0178 and ADR-0190 (schema
revision, strict check), ADR-0203 (room records and their binding). This plan drafts ADR-0298 (see
"Records").

**Architecture:** two new surface references name a room's floor and a room's ceiling. Their paint
entries live in the existing `Project.paint` map under keys built from the room's record id, so the
ADR-0203 binding carries them through wall edits with no code of their own. One core function says
which entry a surface shows (its own, or the story's), and the 3D materials, the 2D room fills, and
the inspector all read through it.

**Tech stack:** TypeScript; unit and component tests through `pnpm test`; browser tests through
the `scene-webgl` and `chromium` projects and the story configuration. The 3D library is used
through `engine/` only.

**Terms:** "story" is one level of the building (`Floor` in the model, "floor" in the labels the
user reads). In this plan "floor" alone means the walking surface, except inside a quoted label or a
type name.

Checked against the code of `main` at `755fcefaa` (release 0.5.0) on 24 December 2026. Line numbers
are as of that commit, and every cycle also names the symbol.

## Decided points

1. **Room records come first.** They are on `main` (#1463, ADR-0203, schema version 19).
2. **The finish is an entry of the existing paint map,** under `room-floor:<record id>` or
   `room-ceiling:<record id>`, not a field of the room record. Every reader of the map (materials,
   images, asset collection, the strict check, undo) works on the entry as it is. The cost is that a
   record stays while a finish names it, which amends one rule of ADR-0203.
3. **The format goes up by one schema revision, with no migration function.** No stored value is
   rewritten, and paint keys are free strings in the schema. An older build that opens a newer
   document keeps the keys and shows the story finish.
4. **The finish follows the room record, as the room name does,** when a room is divided or two
   rooms merge. "What a wall edit does to a room finish" has the cases.
5. **The inspector edits "This room" when a room is selected,** with a switch to all rooms of the
   story. A change of the story finish leaves a room with its own finish alone.

## What the user sees when both issues land

Selecting a room shows a "Finish" section with two switches: "Applies to" ("This room", "All rooms
on this floor") and "Surface" ("Floor", "Ceiling"). "This room" is chosen when a room is selected.
A color, finish, pattern, or image picked there changes that room only: its fill in the plan and
its slab or ceiling in the 3D view. Every other room keeps what it had. A room with no finish of its
own shows the story finish, and the section says "This room uses the finish of all rooms on this
floor." A room with its own finish shows a "Same as all rooms" button, which removes the room's
finish. Applying and removing are one undo step each. Clicking a room's slab or ceiling in the 3D
view, or the room in the plan, makes that room's surface the paint target. The note "Per-room floor
and ceiling finishes are not available yet" goes away. A room keeps its finish when a wall tees into
one of its walls, when it gets a stub, or when one of its walls is deleted and drawn again. A plan
saved before this change opens with the same floors.

Acceptance items of #1276 and the cycles that close them:

| Acceptance item                                                    | Cycles             |
| ------------------------------------------------------------------ | ------------------ |
| 1. Two rooms, two floor finishes, independent, in 2D and 3D        | 3, 7, 8, 9, 10, 14 |
| 2. The same for ceilings (3D only; see decision 9)                 | 3, 7, 8, 12        |
| 3. A room with no finish shows the story finish                    | 2, 7, 9            |
| 4. Splitting a wall that leaves the room intact keeps its finish   | 5                  |
| 5. Save and reload keep each finish; older documents look the same | 6, 14              |
| 6. Apply and remove are one undo step each                         | 3, 4, 13, 14       |
| Clicking a room's floor or ceiling targets that room's surface     | 8, 11              |

## What a wall edit does to a room finish

There is no command that deletes, merges, or splits a room. Rooms are derived, and a wall command is
what makes them come and go. Nor is there a command that splits a wall: a wall that tees into
another one leaves both stored walls whole, and only the derived faces change. After each command
that replaces a story's `walls`, `withRoomRecordBinding` rewrites the faces of each bound record in
the same undo step. Each row was checked on `main` with records that hold no field, the form that a
finish creates.

| Edit                                                        | The finish                                                                                                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A wall tees into the room's wall, or a stub is added        | Stays on the room.                                                                                                                                                                                                             |
| The room is divided                                         | Stays on the part that still bears every old wall face, or else on the part that holds the record's anchor point. The other part shows the story finish.                                                                       |
| An outside wall is deleted, so the room is gone             | Shows nowhere. Record and entry stay stored, and no neighbor takes them. When a new wall closes the room, the finish is back.                                                                                                  |
| The wall to a room with no record is deleted                | Covers the whole merged room.                                                                                                                                                                                                  |
| The wall between two rooms with their own finish is deleted | The merged room shows one of the two: that of the record that keeps the larger share of its wall faces, and on a tie the one stored first. The other record and entry stay stored, and drawing the wall again gives both back. |
| Then "Same as all rooms" on the merged room                 | Shows the story finish. See the note below.                                                                                                                                                                                    |
| Then a purpose of the merged room is set and cleared        | Still shows the story finish. See the note below.                                                                                                                                                                              |
| The story is deleted                                        | Records and entries stay stored and show nowhere. One undo brings all back.                                                                                                                                                    |

**Note on the merged room.** `main` binds records on each derivation. If the record that holds the
merged room is removed, the record that was set aside takes the room at once. For the room commands
that is the behavior of `main`: clear the last field of a merged room, and the fields of the other
former room appear. For a finish it would mean that "back to the finish of all rooms" shows the
finish of a room that is gone. So an empty record is removed only when no other record would then
take its room (decision 5).

The rule holds for the room commands too. An earlier form of this plan left them as they were on
`main`, with only the room name in mind. The review of cycle 4 showed what that does once rooms
have finishes: go back to the story finish in a merged room, set a purpose, clear it, and the floor
changes to the finish of the other former room. The same three steps in another order kept the
story finish. A room command now keeps an empty record under the same rule as the clear of a
finish, so the result does not depend on which command empties the record. For a merged room
without any finish this also changes what `main` does: clearing the last field leaves the room
without that field, and the fields of the other former room come back only with the wall. The
correction at the end of cycle 4 has the tests.

## Global constraints

- Layer rules (`ARCHITECTURE.md`, `.claude/rules.md`): `core/` imports no React, no 3D library, no
  DOM. `engine/` is the only importer of the 3D library and imports only `core/`. `editor/` imports
  `core`, `session`, `bridge`. Every mutation is a command passed to `dispatch`; no component
  writes to the project.
- No new runtime dependency. The keys of every other surface keep their form and meaning. No stored
  paint entry is rewritten.
- A room key is only ever stored with a record id. The id of a room that has no record is never
  written to the document.
- `pnpm rgb:audit` counts `test:` then `feat:` or `fix:` then `refactor:` (an empty marker when the
  review finds nothing). It does not count `test(e2e):`, `docs:`, or `build:`. A `feat:` commit may
  not change a test file, and a `test:` commit may change only test files, `testing/` folders,
  fixtures, `-test-support` files, and stories. `pnpm green:proof` fails a cycle whose new tests
  all pass before the `feat:` commit.
- The test author does not read implementation bodies; the implementer does not read test files. A
  RED that changes a public name, a union, or a shared field greps every construction site, updates
  the tests, fixtures, and stories that use it, and runs `pnpm typecheck`. If GREEN finds a case
  the cycle did not name, the implementer stops and reports.
- Each cycle lists the files that may change. An agent that needs another file stops and reports. No
  agent runs `git stash`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers
  outside tests, stories, registries, and config. `core/model/paint.test.ts` (281 lines) is full, so
  new cases go into new test files. New editor parts go in the sibling files the cycles name, not
  into `editor/plan/plan-view.tsx` or `editor/plan/draw-plan.ts` beyond the lines a cycle states.
- Commit subjects: Conventional Commits, plain English, at most 100 characters, no milestone code,
  no cycle or pull request number, no trailers.
- Local gate before each push, each exit code read on its own: `pnpm typecheck`, `pnpm lint`,
  `pnpm format:check`, `pnpm test`, `pnpm build`, `pnpm schema:check`, and
  `pnpm rgb:audit --range origin/main..HEAD`. Pull request 2 also runs
  `pnpm exec playwright test --project=scene-webgl` and `--project=chromium`.
  `/clean-code-review` and `/review` run before every merge; merges are merge commits after
  `ci-complete` is green.
- Records are human-read prose: no em-dashes, the `humanizer` skill runs on them, and
  `pnpm knowledge:index` runs after each. US English in all new text (color, story, labeled).

## Review focus

Inputs the issues do not name and a user will meet. Each is pinned by a test in the cycle that owns
the code.

1. **A second apply from a view that has not caught up.** The first finish on a room creates its
   record and changes the room's id. `main` does not guard this case today: a room command built
   from the old id passes, because it looks the room up by its wall faces, and stores a second
   record that binds to no room. For a finish the second color would be stored and never shown. The
   paint handler must refuse such a command. Pinned in cycles 3 and 13.
2. **Removing the wall between two rooms that each have their own finish,** and then going back to
   the story finish. Pinned in cycles 4 and 5.
3. **Removing a story whose rooms have finishes.** Pinned in cycle 5.
4. **A room key whose record does not exist** (a file edited by hand). The document loads and passes
   the strict check, the room shows the story finish, and the key is still there after a save. Pinned
   in cycle 6.
5. **A room inside a room, and a room with a custom outline.** Both rooms bind records of their own
   on `main`. Pinned in cycles 8 and 9.

## Decisions this plan makes

1. The new references, in `core/model/paint.ts`, as one more member of the `SurfaceRef` union (which
   now also holds the roof, chimney, and porch kinds):

   ```ts
   export type RoomSurfaceKind = 'room-floor' | 'room-ceiling'
   export interface RoomSurfaceRef {
     kind: RoomSurfaceKind
     floorId: string // the story, so the default is found from the reference alone
     roomId: string // the room's scene id; every room has one
     roomRecordId?: string // absent until the room has a record
   }
   ```

   A reference names the room by its scene id because a room has no stored identity until its first
   record. `roomSurfaceRef(kind, room)` builds one from a room node.

2. Keys: `surfaceKey(ref)` gives `room-floor:<roomRecordId>` or `room-ceiling:<roomRecordId>`, and
   `<kind>:<roomId>` for a room without a record. The second form exists so that two rooms without
   records still compare as different surfaces in the selection store and the material cache. Only
   the first form is stored. The record id is the whole remainder of the key, separators included:
   a record from the version 19 migration keeps its old key of joined wall ids as its id, and a
   hand-made id can hold a colon. `surfaceKeyOwnerId`, which reads the second part of a key today,
   returns the whole remainder for the two room kinds.
3. `shownSurfaceKey(paint, ref)` is the single rule for the default: a room reference that has a
   record id and an entry gives its own key; any other room reference gives the story key
   (`floor:<floorId>` or `ceiling:<floorId>`); every other reference gives `surfaceKey(ref)`. A room
   without a record never reads the map under its own key. `resolveSurfacePaint(project, ref)`
   returns the shown entry; the new `ownSurfacePaint(project, ref)` returns only the surface's own.
   Roof planes keep their own rule (`surfaceDrawnAs`, and `shownTreatment` in the roof's finish
   section). It is not reused here because it takes the fallback from the caller, which would make
   the plan, the inspector, and the 3D view each supply it.
4. No new command type. `paint/assign` and `paint/clear` gain one optional field each
   (`room?: RoomTarget`, `roomRecordId?: string`). The creators `assignSurfaceTreatment`,
   `assignSurfacePaint`, and `clearSurfacePaint` fill them in for a room reference, so the color,
   finish, pattern, and texture pickers dispatch what they dispatch today.
5. Assigning to a room with no record creates the record inside the same command (no name, no
   other field), with the id fixed when the command is created, so the command gives the same
   document on every copy it is applied to. A record that holds no field and that no finish names
   is removed, unless another stored record would then take its room. That one rule serves the
   clear of a room's last finish and the room commands that clear a record's last field, so a room
   command keeps a record that a finish names, and keeps the empty record of a merged room. A wall
   command never copies or removes a finish.
6. An entry that no room uses (its record is unbound, or its story was removed) stays in the map
   and shows nowhere, the way a wall-face entry of a deleted wall does today. Roofs, porches,
   chimneys, and bay facets do drop their paint when they are removed, but each of those is removed
   by a command, and a room is not. Cleaning up is not part of this plan.
7. Format: `CURRENT_SCHEMA_REVISION` goes from 6 to 7 of version 19. Other open work for 0.6.0 also
   raises it (#1651, #1334, #1725), so the number is taken again at the merge; see cycle 6. The
   schema's `paint` description states the room key rule. No migration function and no change to any
   stored value.
8. 2D: each room's fill takes the tint of the floor finish it shows. `DrawPlanOptions.roomFillColor`
   becomes `roomFillColors: ReadonlyMap<string, string>` (room id to hex).
9. A ceiling finish has no 2D depiction, as ADR-0056 already records. Acceptance item 2 is met in
   the 3D view and the inspector.
10. Selecting a room makes that room's floor the paint target. An active surface of the same room
    is kept. An active room surface whose room id no longer exists (the room just got or lost its
    record) carries its kind to the selected room, so "Ceiling" stays chosen across the first
    ceiling color.
11. The Paint panel component keeps its two story rows. Only its tests and its story mount it, so it
    gets no per-room rows; its editor already works on whatever surface is active.
12. The plan exporter does not tint room fills from paint today and does not start to here.
13. Labels: section "Finish"; switch "Applies to" with "This room" and "All rooms on this floor";
    hint "This room uses the finish of all rooms on this floor."; hint for the story scope "Rooms
    with their own finish keep it."; button "Same as all rooms", after the roof section's "Same as
    the roof".

## What `main` provides

The gate of the first version of this plan is met. The names it consumes, as they are on `main`:

```ts
// core/model/types.ts
Project.roomRecords?: readonly RoomRecord[]
interface RoomRecord extends RoomOverride {
  readonly id: string
  readonly floorId?: string
  readonly boundary: readonly RoomFaceRef[]
  readonly anchor?: Point
}
// core/scene/scene-graph.ts
RoomSceneNode.recordId?: string // the node id is `room:record:<id>` or `room:faces:<faces>`
// core/topology/room-ids.ts: ROOM_RECORD_ID_PREFIX, roomIdFromRecord, recordIdFromRoomId
// core/commands/handlers/room-commands.ts, exported
interface RoomTarget { readonly roomId: string; readonly recordId: string }
function roomTarget(room: { readonly id: string; readonly recordId?: string }): RoomTarget
// core/commands/handlers/room-commands.ts, private today
function holdsAnyField(record: RoomOverridePatch): boolean // `extensions` counts as a field
function newRoomRecord(state: Project, target: RoomTarget): RoomRecord // throws on an unknown room
function updateRoomRecord(state: Project, target: RoomTarget, patch: RoomOverridePatch): void
```

- Handlers are not wrapped one by one. `registerAllProjectCommands` calls
  `bindRoomRecordsInEveryHandler(registry)` last, so the paint handlers are covered and
  `paint-commands.ts` needs no registration change.
- `dispatch` returns a `DispatchOutcome`: `applied` with a change set, `unchanged` when the content
  is as before (no undo step), or `rejected` with a rule. A plain `Error` in a handler is a fault: it
  rolls the command back and is thrown. Undo and redo put back the stored slices and run no handler.
- The bridge keeps a room selected when its id changes (`followSelectedRooms` in
  `bridge/selection/room-selection-follower.ts`, mounted by the selection provider), on a dispatch,
  an undo, and a redo. No editor code is needed for it.
- The image textures of #1272 are on `main`: the `tiled-image` treatment, the texture picker, and
  the image lookup of the material provider. #1561 makes the edits they need.
- ADR-0295 and the story ceiling height control (`editor/shell/floor-heights-section.tsx`) change no
  data that a room finish uses. The control writes `Floor.defaultCeilingHeight` and leaves the
  `walls` list and the room records alone. A room keeps its own `ceilingHeight` in its record beside
  a finish. ADR-0295 does change what cycle 8 edits: the base cap of a slab is a mesh of its own.

## Baselines

- Must not move: `scene-adjacent-rooms-webgl.png`, `scene-shell-painted-webgl.png`, the story joint
  captures, the finish-contrast and color-accuracy gates (story keys resolve as before), and the
  plan view baselines.
- New: `scene-adjacent-rooms-finishes-webgl.png` (cycle 10) and the story baselines of the new
  `Editor/RoomFinishSection` stories (cycle 14; the Linux ones come from the CI run).
- Move on purpose: the existing `Editor/RoomFinishSection` and room inspector story baselines (new
  label, new switch).

## Order

| Pull request | Branch                                     | Cycles  | Lands                                             |
| ------------ | ------------------------------------------ | ------- | ------------------------------------------------- |
| 1            | `feat/finish-one-room`                     | 1 to 6  | model, commands, format, records; closes #1560    |
| 2            | `feat/room-floor-and-ceiling-finish-views` | 7 to 14 | 3D, 2D, inspector, stories, journey; closes #1561 |

Pull request 1 is safe alone: nothing creates a room entry until pull request 2. If both are ready
together they may land as one. #378 also changes the finish sections and the pattern family lookup,
so both pull requests land before it, or the lanes keep apart by file.

---

## Pull request 1: model, commands, and format

Shared by the tests of cycles 3 to 6, written in the RED of cycle 3:
`core/commands/testing/room-finish-fixtures.ts` (new). It exports `twoRoomProject()`, which is
`twoLoopsWithoutRecords()` of `room-record-fixtures.ts` with one more wall on the ground story
(`GROUND_FLOOR_ID`, a loop of 4000 by 3000 mm from the origin) from (2000, 0) to (2000, 3000) under
the id `g-partition`, so the story has a left and a right room and no records; `LEFT_POINT`
(1000, 1500) and `RIGHT_POINT` (3000, 1500); and `roomNodeAt(project, point)`, the ground story node
of `deriveSceneGraph(project).rooms` whose `clearPolygon` holds the point. Tests dispatch through
`dispatcherFor(project)` of `room-record-fixtures.ts`, which wires every project command as the
application does.

### Cycle 1: a room's floor and ceiling are surfaces with their own keys

**Test file:** `core/model/room-surface.test.ts` (new).

**Implementer may touch:** `core/model/paint.ts`, `core/index.ts`, and any file `pnpm typecheck`
names for a switch over `SurfaceRef['kind']` that no longer covers every kind. On `main` that is
only `surfaceKeyParts` in `paint.ts` itself. In another file the new kinds take the branch `floor`
and `ceiling` take today.

**Public signatures** (all exported from `core/index.ts` too, with the two types of decision 1):

```ts
export function roomSurfaceRef(
  kind: RoomSurfaceKind,
  room: { readonly id: string; readonly floorId: string; readonly recordId?: string },
): RoomSurfaceRef
export function roomSurfaceKey(kind: RoomSurfaceKind, roomRecordId: string): string
export function isRoomSurface(ref: SurfaceRef): ref is RoomSurfaceRef
/** The surface of the whole story that a room surface falls back to. */
export function storySurfaceOf(ref: RoomSurfaceRef): SurfaceRef
```

**RED:**

- `roomSurfaceRef('room-floor', { id: 'room:record:r1', floorId: 'f1', recordId: 'r1' })` equals
  `{ kind: 'room-floor', floorId: 'f1', roomId: 'room:record:r1', roomRecordId: 'r1' }`. Without
  `recordId` the result has no `roomRecordId` property.
- `surfaceKey` of that reference is `'room-floor:r1'`; of the ceiling one, `'room-ceiling:r1'`.
- For a room `{ id: 'room:faces:x', floorId: 'f1' }` the key is `'room-floor:room:faces:x'`. Two
  rooms without records give different keys, and one room's floor and ceiling give different keys.
- `roomSurfaceKey('room-floor', 'a|b:c')` is `'room-floor:a|b:c'` (the id is kept whole), and
  `surfaceKeyOwnerId('room-floor:a|b:c')` and `surfaceKeyOwnerId('room-ceiling:a|b:c')` are
  `'a|b:c'`.
- `isRoomSurface` is true for both new kinds and false for one reference of each other kind family:
  `wall-face`, `floor`, `ceiling`, `roof-plane`, `chimney`, `porch-floor`, `porch-ceiling`.
- `storySurfaceOf` gives `{ kind: 'floor', floorId: 'f1' }` for a room floor and
  `{ kind: 'ceiling', floorId: 'f1' }` for a room ceiling.
- `wholeSurfaceOf` (`core/paint/whole-surface.ts`) returns a room reference unchanged.

**Same RED step:** none. The keys of the other kinds are pinned by `paint.test.ts`,
`paint-key-owner-of-a-facet.test.ts`, `roof-deck-key.test.ts`, and `roof-gutter-key.test.ts`, which
must pass unchanged.

**GREEN:** the types of decision 1, the four functions, a room family in `surfaceKeyParts` beside
the roof and porch families, and the whole remainder in `surfaceKeyOwnerId` for the two room kinds.

**Commits:** `test: name a room's floor and ceiling as paint surfaces`,
`feat: add surface references for a room's floor and ceiling`, `refactor: ...` or an empty marker.

### Cycle 2: a room surface shows its own finish, or the story's

**Test files:** `core/paint/room-finish.test.ts` (new), `core/paint/resolve-surface-paint.test.ts`
(added cases).

**Implementer may touch:** `core/paint/room-finish.ts` (new),
`core/paint/resolve-surface-paint.ts`, `core/index.ts`.

**Public signatures** (exported from `core/index.ts`; `resolveSurfacePaint` keeps its signature):

```ts
// core/paint/room-finish.ts
export type PaintMap = Readonly<Record<string, SurfaceTreatment>>
/** The key of the paint entry a surface shows, whether or not the map holds that entry. */
export function shownSurfaceKey(paint: PaintMap | undefined, ref: SurfaceRef): string
// core/paint/resolve-surface-paint.ts
export function resolveSurfacePaint(project: Project, ref: SurfaceRef): SurfaceTreatment | undefined
export function ownSurfacePaint(project: Project, ref: SurfaceRef): SurfaceTreatment | undefined
```

**RED** (with `A`, `B`, `C` three different treatments, `room` a floor reference with record
`r1` on story `f1`):

- Paint `{ 'room-floor:r1': A, 'floor:f1': B }`: `shownSurfaceKey` is `'room-floor:r1'`,
  `resolveSurfacePaint` is `A`, `ownSurfacePaint` is `A`.
- Paint `{ 'floor:f1': B }`: the key is `'floor:f1'`, resolve is `B`, own is `undefined`.
- No paint map: the key is `'floor:f1'`, resolve and own are `undefined`.
- Paint `{ 'floor:f1': B, 'ceiling:f1': C }`: the room ceiling resolves to `C`, never `B`.
- Paint `{ 'room-floor:r1': A, 'ceiling:f1': C }`: the room's ceiling resolves to `C` (a floor
  finish gives the ceiling nothing).
- Paint `{ 'room-floor:r2': A, 'floor:f1': B }`: the room with record `r1` resolves to `B`.
- A reference with no `roomRecordId`, and a map that holds an entry under that reference's own
  `surfaceKey`: the shown key is still the story key, and own is `undefined`.
- For a wall face, a story floor, a story ceiling, and a roof plane with an `edgeId`,
  `shownSurfaceKey` equals `surfaceKey` and own equals resolve, with and without an entry.

**Same RED step:** none. The existing cases of `resolve-surface-paint.test.ts` pass unchanged.

**GREEN:** decision 3.

**Commits:** `test: show the story finish in a room that has none of its own`,
`feat: resolve the finish a room surface shows`, `refactor: ...`.

### Cycle 3: applying a finish to one room

**Test files:** `core/commands/room-finish-commands.test.ts` (new, through the dispatcher),
`core/commands/handlers/room-finish-command-params.test.ts` (new, the creators alone).

**Implementer may touch:** `core/commands/handlers/paint-commands.ts`,
`core/commands/handlers/room-finish-record.ts` (new),
`core/commands/handlers/room-commands.ts` (only to export `newRoomRecord` and `holdsAnyField`).

**Public signatures:**

```ts
// core/commands/handlers/paint-commands.ts; the creators keep their signatures
export interface AssignSurfaceTreatmentParams {
  key: string
  treatment: SurfaceTreatment
  /** For a room's own floor or ceiling: the room, and the record the finish belongs to. */
  room?: RoomTarget
}
// core/commands/handlers/room-finish-record.ts, for the paint handlers only
/** Whether the record of the target is stored, after creating it for a room that has none. */
export function ensureRoomRecord(state: Project, target: RoomTarget): boolean
```

**RED, creators:**

- For a floor reference with `roomRecordId: 'r1'`, `assignSurfaceTreatment(ref, t)` has type
  `'paint/assign'` and params
  `{ key: 'room-floor:r1', treatment: t, room: { roomId: ref.roomId, recordId: 'r1' } }`.
- For a reference with no record, `params.room.recordId` is a non-empty string, `params.key` equals
  `roomSurfaceKey('room-floor', params.room.recordId)`, and two calls give two different ids.
- `assignSurfacePaint(ref, color)` gives the same `key` and `room` form and the `matte` finish.
- For a wall face, a story floor, and a story ceiling, the params have no `room` property.

**RED, dispatched on `twoRoomProject()`:**

- Assign to the left room's floor: the outcome is `applied` with the parts `paint` and
  `roomRecords` and no element or floor listed. `roomRecords` holds exactly one record, with the
  command's id, the story's id, a boundary, and an anchor, and no other key. `paint[key]` is `t`.
  The left room node now has that `recordId` and the right one has none. `resolveSurfacePaint` gives
  `t` for the left room's floor and `undefined` for the right room's.
- One `undo()` returns `paint` and `roomRecords` to their values before (both absent) and the left
  room to its former id. `redo()` gives the same record id and the same key again.
- The same command dispatched on two copies of the project gives two equal projects.
- A room that already has a record (named first): the command adds no record, keeps the name, and
  uses that record's id.
- A floor finish and then a ceiling finish on one room, each built from the current node: two
  entries, one record.
- A finish on the left and then on the right room: two records, two entries, and each room shows its
  own.
- A story-wide assign creates no record.
- Review focus 1: build two commands from the left room's node while it has no record, and dispatch
  both. The first is `applied`; the second is `unchanged`; there is one record and one entry, and
  the room shows the first treatment.
- A command whose `room.roomId` names no room and whose `room.recordId` names no record is
  `unchanged`, and the project has no `paint` and no `roomRecords`.

**Same RED step:** the fixture file named above. No command sample changes:
`project-command-samples.ts` holds one sample for each command type, there is no new type, and the
extensions fixture has no closed room. The sweeps over the samples (repeatable commands, undo and
redo, schema, extensions, the change set of each handler file) must pass unchanged, and so must
`project-command-map-finishes-and-site.test.ts` and `paint-commands.test.ts`.

**GREEN:** the creator builds `roomTarget({ id: ref.roomId, recordId: ref.roomRecordId })` for a
room reference (leaving `recordId` out when it is absent, for `exactOptionalPropertyTypes`) and
takes the key from the target's record id. When `room` is present, the handler returns without
writing if `ensureRoomRecord` is false. `ensureRoomRecord` is true when a record with
`target.recordId` is stored. Otherwise it looks for `target.roomId` among the rooms of
`deriveFloorPlanGeometry(floor, { records: state.roomRecords })` over the floors: there a room
bound to a record has its record id, so a stale faces id finds nothing and the result is false. When
the room is found, it adds `newRoomRecord(state, target)`. `newRoomRecord` alone is not enough,
because it matches faces ids without looking at the records. Reassign the whole `roomRecords` and
`paint` slices, never change them in place, so that one undo restores both.

**Commits:** `test: apply a floor or ceiling finish to one room in one undo step`,
`feat: create the room record when a room gets its own finish`, `refactor: ...`.

### Cycle 4: removing a room's finish, and keeping a record a finish names

**Test files:** `core/commands/room-finish-removal.test.ts` (new, through the dispatcher),
`core/commands/handlers/room-finish-command-params.test.ts` and `core/paint/room-finish.test.ts`
(added cases).

**Implementer may touch:** `core/commands/handlers/paint-commands.ts`,
`core/commands/handlers/room-finish-record.ts`, `core/commands/handlers/room-commands.ts` (the
remove-when-empty test in `updateRoomRecord`), `core/paint/room-finish.ts`, `core/index.ts`.

**Public signatures:**

```ts
// core/commands/handlers/paint-commands.ts
export interface ClearSurfacePaintParams {
  key: string
  /** For a room's own floor or ceiling: the record to remove when nothing else uses it. */
  roomRecordId?: string
}
// core/paint/room-finish.ts, exported from core/index.ts
export function roomRecordHasFinish(paint: PaintMap | undefined, recordId: string): boolean
// core/commands/handlers/room-finish-record.ts, for the paint handlers only
export function dropUnusedRoomRecord(state: Project, recordId: string): void
```

**RED:**

- `clearSurfacePaint` of a room reference with record `r1` has params
  `{ key: 'room-floor:r1', roomRecordId: 'r1' }`; for a wall face and a story floor the params have
  no `roomRecordId`. For a room with no record the params have no `roomRecordId`, and dispatching the
  command is `unchanged`.
- Assign a floor finish to a room with no record, then clear it: the room has its former id,
  `roomRecords` holds no record, and `paint` is absent. One `undo()` brings back the entry and the
  record with the same id.
- A room with a floor and a ceiling finish: clearing the floor keeps the record and the ceiling
  entry. Clearing the ceiling after that removes the record.
- A named room with a finish: clearing the finish keeps the record and the name.
- A room with a purpose and a finish: clearing the purpose (its last field, `setRoomPurpose` with
  `undefined`) keeps the record, and the room still shows its finish. Clearing the finish after that
  removes the record. The same with only a ceiling finish.
- A room with a purpose and no finish: clearing the purpose removes the record, as today.
- A record that holds only `extensions` stays when its room's finish is cleared.
- Clearing a surface whose entry is already gone is `unchanged`, also when the record is empty.
- Review focus 2: both rooms have their own floor finish, the left one applied first, and the story
  has a third. Remove `g-partition` (`removeElements`), then clear the merged room's floor. The
  merged room shows the story finish, not the right room's, and keeps its record. The right room's
  record and entry are still stored.
- `roomRecordHasFinish({ 'room-ceiling:r1': t }, 'r1')` is true, and so is the floor form; with
  `{ 'floor:r1': t }` it is false; with `undefined` it is false; record `'r'` does not match the key
  `'room-floor:r1'`.

**Same RED step:** none. The remove-when-empty cases of `room-commands-fields.test.ts` and
`room-commands.test.ts` have no paint and pass unchanged.

**GREEN:** the clear handler removes the entry; when an entry went and `roomRecordId` is given, it
calls `dropUnusedRoomRecord`. That function returns when the record holds a field
(`holdsAnyField`) or `roomRecordHasFinish` is true. It also returns when the room the record binds
to, in `deriveFloorPlanGeometry(floor, { records })`, would have a `recordId` again with the record
left out of the list (same place in `rooms`: the walls do not change). Otherwise it reassigns
`roomRecords` without the record. In `updateRoomRecord`, the branch that drops an empty record also
asks `roomRecordHasFinish(state.paint, target.recordId)`; nothing else changes there.

**Commits:** `test: remove a room's finish in one undo step and keep its record while in use`,
`feat: remove a room's finish and the record it leaves empty`, `refactor: ...`.

**Correction after the review: one rule for an empty record.** The GREEN above left
`updateRoomRecord` without the question "would another record take the room", so a room command
could bring back the finish of a former room (see the note on the merged room).

- **RED** (`test: keep the empty record of a merged room when a room command empties it`):
  in `core/commands/room-finish-removal.test.ts`, the merged room of review focus 2 with the steps
  clear the floor, set the purpose `kitchen`, clear the purpose, and the same steps with the clear
  of the floor last. Both end with the story finish on the merged room, the left record on it, and
  both records stored. The first order fails before the fix. In
  `core/commands/room-record-edit-table.test.ts`, with no paint at all: two rooms whose records hold
  only a purpose, the partition removed, the purpose of the merged room cleared. The room keeps its
  record, has no purpose, and both records are stored. It fails before the fix.
- **Implementer may touch:** `core/commands/handlers/room-commands.ts`,
  `core/commands/handlers/room-finish-record.ts`, and one new module beside them that both import.
- **GREEN** (`fix: keep the empty record of a merged room when a room command empties it`): move the
  two questions "does a finish name the record" and "would another stored record take its room" out
  of `room-finish-record.ts` into a module that imports neither handler file, as one predicate over
  the project and a stored record (`room-finish-record.ts` imports `room-commands.ts`, so the
  predicate cannot stay where it is). `dropUnusedRoomRecord` and the remove-when-empty branch of
  `updateRoomRecord` both ask it. In `updateRoomRecord` the branch applies only to a record that is
  already stored, and it asks the question against the stored list before the patch; a record that
  must stay is stored with the patch applied, so the cleared field is gone. Nothing else changes:
  a room that is not merged still loses its empty record, and the cases of
  `room-commands.test.ts` and `room-commands-fields.test.ts` pass unchanged.

### Cycle 5: the finish follows its room through wall edits

**Test file:** `core/commands/room-finish-binding.test.ts` (new).

**Implementer may touch:** nothing is expected. If a row fails,
`core/commands/handlers/room-finish-record.ts` only; a cause in the binding rule or in
`core/commands/room-record-binding.ts` is a stop and report.

This cycle pins behavior the binding step of ADR-0203 already gives, so its tests pass when they are
written. It is one `test:` commit with no `feat:` commit. The audit and `green:proof` pool it with
the RED of cycle 6, which fails, so it must land directly before that RED and not at the end of the
branch. To show that the tests can fail, the author runs them once with the paint key of the left
room changed by hand, and says so in the report.

**Cases** (each on `twoRoomProject()`, the left room holding its own floor and ceiling finish by
command and the story holding another; "shows" is `resolveSurfacePaint` on the current node):

- A new wall from (-900, 1200) to (0, 1200) tees into the left room's west wall from outside: the
  left room shows its own floor and ceiling; the right room shows the story's.
- A stub from (1000, 0) to (1000, 700): the same.
- A closet in the corner, walls (0, 600) to (600, 600) and (600, 600) to (600, 0): the main part
  keeps the finish; the closet shows the story's.
- A partition from (0, 1000) to (2000, 1000): the part that holds the record's anchor (read it from
  `roomRecords`) keeps the finish; the other part shows the story's.
- `g-west` deleted: no room shows the finish, and record and entries are still stored. Drawn again
  from (0, 3000) to (0, 0): the finish is back on the left room.
- `moveWallEndpoint` of both ends of `g-partition` to x = 2500: both rooms keep what they show.
- Only the left room has a finish and `g-partition` is deleted: the merged room shows the left
  room's finish.
- Review focus 2: both rooms have their own floor finish, the left one applied first, and
  `g-partition` is deleted. The merged room shows the left room's finish, both entries and both
  records are stored, and one `undo()` gives each room its own finish again. Drawing the wall again
  instead of the undo gives the same.
- Review focus 3: the story is removed (`removeFloor`). `deriveSceneGraph` does not throw, the
  records and entries are stored, and the encoded document decodes. `undo()` restores both rooms'
  finishes.

A property test for a stored wall that is replaced by two is not repeated here:
`core/topology/room-records-rebind-properties.test.ts` pins the binding for it, and no command does
such a split.

**Commit:** `test: keep a room's finish through tees, stubs, redraws, and merges`.

### Cycle 6: the format carries room finishes

**Test files:** `core/format/codec/encode-document-room-finishes.test.ts` (new, in the node
environment like `encode-document-roof-gutter.test.ts`), `tests/format/schema-drift.test.ts` (the
reminder case), `storage/project-files/referenced-assets.test.ts` and
`core/format/best-effort-read.test.ts` (one added case each).

**Implementer may touch:** `core/model/factories.ts` (`CURRENT_SCHEMA_REVISION` and one sentence in
its comment), `core/model/types.ts` (the comment of `Project.paint`, which is the source of the
schema's description), `schema/README.md` (one sentence in "Revisions"), and what
`pnpm schema:generate` writes: `schema/19/revision-7/vernacular.schema.json` (new) and
`core/format/generated/*`. `core/model/known-keys.json` must not change. The generated files belong
to the `feat:` commit, because the drift test compares them.

**Public signatures:** none new. The tests use `encodeDocument`, `decodeDocument`, and the helpers
`valueOf`, `writtenDocument`, `failureKindOf`, and `publishedSchema` of
`tests/format/schema-revision-test-support.ts`.

**The revision number.** On `main` the version is 19 and the revision is 6 (box gutters), so this
plan takes 7. #1651, #1334, and #1725 each raise the revision too. Whichever lands second takes the
next free number at its merge: rebase, raise the constant again, change the reminder case, the test
constant, `schema/README.md`, the format specification, and ADR-0298, and run
`pnpm schema:generate`. Never edit a `schema/19/revision-<n>` folder that is on `main`.

**RED:**

- The reminder case of `schema-drift.test.ts` expects revision 7 while the version is 19.
- `const REVISION_WITH_ROOM_FINISHES = 7`: `CURRENT_SCHEMA_REVISION` is at least that number, and
  the `paint` description of `publishedSchema(19, REVISION_WITH_ROOM_FINISHES)` contains
  `room-floor:<roomRecordId>` and `room-ceiling:<roomRecordId>`.
- The published schemas of revisions 6 and 7, without `$id` and without the `paint` description, are
  equal.
- A project built by commands (two rooms; story floor solid; left room floor a pattern and ceiling
  solid) encodes and decodes to the same `paint` and `roomRecords`, and each room shows what it
  showed. The written document carries the revision of this build.
- The written document with `meta.schemaRevision` set to 6 and no room entries decodes to the same
  `paint`, and every room shows the story floor.
- The written document with its room entries and `meta.schemaRevision` 6 decodes, and the left room
  shows its finish.
- Review focus 4: an entry `room-floor:ghost` with no such record. The document decodes
  (`failureKindOf` is `undefined`), every room shows the story finish, and the entry is present
  after encoding again.
- A room record with no field at all decodes and is written back as it was.
- `collectReferencedAssets` and the best-effort reader each include the texture of a `tiled-image`
  entry stored under a room key.

The repair of ADR-0190 needs no case: `core/repairs/mixed-paint-entry.ts` matches every entry below
`/paint/` and never reads a key.

**GREEN:** raise the revision, change the comment of `Project.paint` to the text below, and run
`pnpm schema:generate`.

```text
Surface paint assignments keyed by surfaceKey(ref). An entry under `room-floor:<roomRecordId>` or `room-ceiling:<roomRecordId>` is one room's own finish and replaces, for that room, the entry of its story under `floor:<floorId>` or `ceiling:<floorId>`. An entry whose room record is missing is kept and shows nowhere. Absent means none.
```

**Gate:** `pnpm schema:check` passes; the version fixture tests pass with no fixture edited (a
fixture keeps the revision it was written at, and the shape of the schema does not change).

**Commits:** `test: store and reload a room's floor and ceiling finish`,
`feat: publish schema version 19 revision 7 with a room's own floor and ceiling finish`,
`refactor: ...`.

Pull request 1 also carries the records listed under "Records". `pnpm policy:check` fails a change
to a file in `docs/specs/` when the range adds or changes no decision record, so
ADR-0298 and the specification edits go into one pull request.

---

## Pull request 2: views and controls

Corrected against `main`, but not yet written to the detail of pull request 1. Read the code again
when it starts, since #378 and other open work touch the same files.

### Cycle 7: 3D materials read the finish a surface shows

**Files:** `engine/materials/surface-material-provider.ts`, `engine/scene-view/floor-build.ts`
(`floorImagesOf`), and their tests, in new files where the old one is full.

**RED** (roles are the ones the room builder passes: `top` for the slab and `base` for the ceiling;
the base cap of a slab has the role `slabBase`, which takes no finish):

- Paint `{ 'floor:f1': red, 'room-floor:r1': blue }`: the material for the floor of the room with
  record `r1` is blue; for the floor of a room with no record it is red.
- Two rooms without their own finish get the same material instance (one material per shown key);
  the room with its own gets another.
- The same cases for ceilings with `ceiling:f1` and `room-ceiling:r1`.
- No paint: a room reference gets the neutral material of its role, the same instance a story
  reference gets today. `slabBase` stays neutral for a painted room.
- A pattern entry under a room key gives the same parameters and the same `placement` as that entry
  under a story key.
- A room without its own finish gets the story's image and placement; a room with its own
  `tiled-image` gets its own. A room with its own solid color on a story with an image shows the
  color, not the image, and has no placement.
- The images of a story keep an entry `room-floor:<record id>` for a room of that story and leave it
  out for another story, also when the record id holds a colon. Today `floorImagesOf` keeps only the
  images whose owner is the story, one of its elements, or a wall, so a room's image would never be
  drawn. The owners gain the `recordId` of each room node of the story.

**GREEN:** `material(role, ref)` and `placement(role, ref)` look up and cache by
`shownSurfaceKey(this.paint, ref)`, for `images` as for `paint`. The provider learns from the paint
map which entry a room shows, so an image that is still loading leaves its room on the entry's tint
and not on the story's image.

**Commits:** `test: give each room the material of the finish it shows`,
`feat: resolve 3D materials through the shown finish`, `refactor: ...`.

### Cycle 8: each room's slab and ceiling carry the room's surface

**Files:** `engine/scene/room-builder.ts` (the two reference lines, 209 in `buildSlabMeshes` and 237
in `buildCeilingMesh`), `core/scene/surface-roles.ts` (`surfaceRefsByRole`), and tests.

**RED:**

- The floor mesh and the base mesh of the slab have a `userData.surface` equal to
  `roomSurfaceRef('room-floor', node)`, and the ceiling's equals
  `roomSurfaceRef('room-ceiling', node)`, for a node with a `recordId` and for one without.
- With the provider of cycle 7, two room shells on one story have different top materials when one
  room has its own floor finish. The sides, the base cap, and the band stay as they are: the band
  under an outer wall takes the wall's finish (ADR-0295).
- `pickScene` on the left room's slab returns that room's element and its `room-floor` reference; a
  hit on its ceiling from inside returns its `room-ceiling` reference, also under a story whose slab
  base shares the plane of that ceiling (ADR-0295).
- Review focus 5: a ring-shaped room node (one hole) and the room in its hole. Each mesh carries
  its own room's reference, and the two top materials differ when the finishes differ. A room that a
  chimney cuts carries one reference on all its pieces.
- A click on a slab makes the room surface active (`scene-selection-paint-target.test.ts`).
- `surfaceRefsByRole` gives one floor and one ceiling reference for each room of the graph.

**Same RED step** (they compare a slab or ceiling surface with a story reference, or select meshes
by it): `engine/scene/room-builder.test.ts`, `room-builder-slab-base.test.ts`,
`room-builder-slab-band.test.ts`, `room-builder-slab-depth.test.ts`, `room-surface-uvs.test.ts`,
`pick-scene.test.ts`, `room-cut-test-support.ts`, `room-slab-joint-test-support.ts`,
`room-slab-band-test-support.ts`, `engine/scene-view/story-band-pick.test.ts`,
`story-joint-ceiling.test.ts`, `bridge/react/scene-selection.test.ts`,
`scene-selection-paint-target.test.ts`, `core/scene/surface-roles.test.ts`. Run the engine and
bridge tests once to find any other.

**GREEN:** build both references with `roomSurfaceRef`. `wholeSurfaceOf` leaves a room reference
alone, so the first click on a room already targets that room.

**Gate:** `scene-webgl` passes with no baseline moved.

**Commits:** `test: pick one room's floor or ceiling in the 3D view`,
`feat: give each room's slab and ceiling its own surface`, `refactor: ...`.

### Cycle 9: the plan fills each room with the floor finish it shows

**Files:** `editor/plan/use-room-fill-colors.ts` (new; replaces `useFloorFillColor` in
`use-surface-paint-layer.ts`, which loses it), its test, `editor/plan/draw-plan.ts` (the option at
line 133 and `drawRooms`), `editor/plan/plan-scene.ts` (lines 72, 101, 193),
`editor/plan/plan-view.tsx` (lines 62, 148, 179, 487, 490).

**Same RED step** (they name the old option): `draw-plan.test.ts`, `plan-scene-test-support.ts`,
`plan-scene-wall-graph.test.ts`, `tests/performance/reference-plan-scene.ts`.

**Interfaces (produced):**

```ts
// DrawPlanOptions: roomFillColors?: ReadonlyMap<string, string> replaces roomFillColor
export function useRoomFillColors(): ReadonlyMap<string, string> // room node id to hex
```

**RED:**

- `drawPlan` with two rooms and a map that holds one of them: that room is filled with its hex,
  the other with the palette's room fill.
- The hook, story floor red and the left room's own floor blue: the map is left to blue, right to
  red. Only the left room's own: the map holds the left room alone. No paint: an empty map. A
  ceiling finish adds nothing.
- Two stories with rooms: the map holds only rooms of the active story, and a finish on a room of
  the other story does not appear.
- The hook returns the same map object across renders while `paint` and the rooms array are the
  same objects.
- Review focus 5: a room with a custom outline and the ring-shaped room each get their entry, and
  `drawPlan` fills them on the outline it uses today.

**GREEN:** the hook resolves `roomSurfaceRef('room-floor', room)` through `resolveSurfacePaint` and
takes the tint with `surfaceTintHex`.

**Commits:** `test: fill each room in the plan with the floor finish it shows`,
`feat: tint room fills per room`, `refactor: ...`.

### Cycle 10: a harness scene with one finished room

**Files:** `bridge/react/adjacent-rooms-fixture.ts`, its test, `bridge/react/harness-fixtures.ts`,
its test, `app/harness-paint.ts` (one more entry of `NAMED_PAINT_STORES`), its test,
`e2e/tests/scene-visual-regression.spec.ts`, the new baseline.

**RED:**

- A new fixture `adjacent-rooms-finishes`: the adjacent rooms project plus one room record with the
  fixed id `left-room` bound to the left room, and a camera pose above the walls that shows both
  floors. Its left room node has `recordId: 'left-room'`; its right room has none.
- The `adjacent-rooms` fixture graph is deep-equal to what it was.
- `?paint=room-finishes` gives exactly three entries: `floor:demo` (`#cc6633`, matte),
  `room-floor:left-room` (`#3f6f9f`, matte), `room-ceiling:left-room` (`#e8dcc0`, matte).

**GREEN:** the fixture and the harness value.

**Then** `test(e2e): capture two rooms with different floor finishes`: one case beside the
adjacent rooms capture loads `&scene=adjacent-rooms-finishes&paint=room-finishes` and stores
`scene-adjacent-rooms-finishes-webgl.png`. If the ceilings hide the floors from that pose, stop and
report; do not remove the ceilings.

**Commits:** `test: describe a harness scene with one finished room`,
`feat: add the finished-room harness scene`, `refactor: ...`, then the `test(e2e):` commit.

### Cycle 11: selecting a room targets that room's floor

**Files:** `editor/paint/entity-surface.ts` (`roomPaintTarget`, `isSurfaceOfRoom`,
`isSurfaceOfSelection`), `entity-surface.test.ts`, `use-entity-surface-bridge.test.tsx`,
`editor/paint/paint-panel.test.tsx` (one added case, no source change).

**RED:**

- One room selected, no active surface:
  `{ kind: 'select', surface: roomSurfaceRef('room-floor', room) }`.
- The active surface is that room's floor or ceiling: `{ kind: 'keep' }`.
- The active surface is the story floor, or another room's surface: the selected room's floor is
  selected.
- The active surface is a `room-ceiling` whose `roomId` is not among the rooms: the selected
  room's ceiling is selected (decision 10). The same for `room-floor`.
- `isSurfaceOfSelection`, which decides whether the library may put a texture on the active surface,
  is true for the selected room's own floor and ceiling and for its story's floor and ceiling (the
  "All rooms" scope), and false for another room's surface and for another story.
- Wall, roof, chimney, bay, and other selections behave as today (pins).
- Paint panel: with a room surface active, the editor shows and its color pick dispatches a
  `paint/assign` whose params carry `room`; neither story row is pressed.

**GREEN:** the rule of decision 10 in `roomPaintTarget`. The two callers of `isSurfaceOfRoom` now
need different answers, so it splits in two.

**Commits:** `test: make the selected room's own floor the paint target`,
`feat: target the room's surface when a room is selected`, `refactor: ...`.

### Cycle 12: the inspector edits this room or all rooms

**Files:** `editor/plan/room-finish-section.tsx`, its test, its stories,
`editor/plan/room-finish-scope.tsx` (new, the "Applies to" switch and the scope hints), its test,
`editor/elements/room/room-inspector.tsx` (the section's props at the end of `RoomInspector`;
`roomsSharingFloor` is deleted), `core/registries/surface-patterns.ts` (`patternFamilyFor`),
`editor/paint/pattern-picker.tsx` (`PATTERN_LEGENDS`), `editor/library/use-texture-apply.ts` (line
32 reads the map by the surface's own key), and their tests.

**Same RED step** (they expect the old label): `room-inspector.test.tsx`,
`room-inspector.stories.tsx`, `editor/shell/inspector-sections.test.tsx`,
`editor/shell/inspector-selection.test.tsx`.

**Interfaces (produced):**

```ts
interface RoomFinishSectionProps {
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId'>
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined // the shown finish
  ownTreatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}
```

**RED:**

- The section label is "Finish". A group "Applies to" has "This room" and "All rooms on this
  floor"; "This room" is chosen when the active surface is a surface of this room or is none of
  this story's.
- Choosing "All rooms on this floor" makes the story floor (or ceiling, by the "Surface" switch)
  the active surface; choosing "This room" makes the room's.
- The "Surface" switch keeps the scope: from the room's floor to the room's ceiling, and from the
  story floor to the story ceiling.
- In "This room", a color pick dispatches one `paint/assign` whose key is a room key; in "All
  rooms on this floor" its key is `floor:<floorId>` and it has no `room`.
- A room with no finish of its own shows the story's color in the picker and the hint "This room
  uses the finish of all rooms on this floor." A room with its own shows its own and no hint. A pick
  of the color that is already shown dispatches nothing, as today, so the room keeps following the
  story.
- In the story scope the hint is "Rooms with their own finish keep it."
- `patternFamilyFor('room-floor')` is the floor family and `patternFamilyFor('room-ceiling')` is
  undefined, and the pattern picker shows for a floor in both scopes with the legend "Floor
  pattern". Both tables are keyed by kind and would leave the picker out without a type error.
- The texture picker and the library's "apply" both work on the room surface, and the library marks
  the story's texture as active for a room that shows it.
- The note about per-room finishes not being available, the `roomsOnFloor` prop, and their test
  cases are deleted. A story with five rooms shows the controls.
- Stories: this room with its own floor finish; this room using the story finish; all rooms;
  ceiling in this room.

**GREEN:** scope and kind come from the active surface; the edited reference is
`roomSurfaceRef(...)` or the story reference. The inspector passes the room node,
`resolveSurfacePaint`, and `ownSurfacePaint`.

**Commits:** `test: choose between this room and all rooms in the finish section`,
`feat: edit one room's floor and ceiling finish in the inspector`, `refactor: ...`.

### Cycle 13: back to the story finish, with the room still selected

**Files:** `editor/plan/room-finish-section.tsx`, its test, its stories,
`editor/elements/room/room-inspector-finish.test.tsx` (new, with a real session, the selection
provider, and the surface bridge). The planned hook that kept the room selected is not needed:
`followSelectedRooms` does it.

**RED:**

- In "This room", a room with its own finish for the shown surface has a button "Same as all
  rooms". A click dispatches one `paint/clear` with that room key. The button is absent in the story
  scope and for a room with no finish of its own on that surface.
- With a real session and the left room (no record) selected: after a color pick the finish
  section still shows, "This room" is still chosen, and `roomRecords` has one record. A second
  pick changes the same entry and adds no record (review focus 1).
- With "Ceiling" chosen first, the first ceiling color leaves "Ceiling" chosen.
- After "Same as all rooms" the section still shows for the same room, `roomRecords` is empty
  again, and the picker shows the story's color.
- `undo()` after an apply and `undo()` after a removal each leave the same room selected.
- Story: this room with its own finish, showing the button.

**GREEN:** the button. The bridge rule of cycle 11 moves the active surface when the id changes.

**Commits:** `test: return a room to the story finish and keep it selected`,
`feat: remove a room's own finish from the inspector`, `refactor: ...`.

### Cycle 14: the journey and the story baselines

**Files:** `e2e/tests/journeys/room-floor-and-ceiling-finish.spec.ts` (new),
`e2e/journey-coverage.json` (the matrix that `pnpm integration:audit` reads), the story snapshot
directories. Check the journeys that finish the floor of a one-room plan (`edit-color`,
`image-texture-finish`, `perceived-color-readout`): their picks now paint the room and not the story.

**`test(e2e): finish one room and leave its neighbor alone`:** draw two rooms that share a wall;
select the first and pick a floor color; the plan pixel at the first room's center has the new
color and the pixel at the second room's center does not change; open the 3D view and check the
same two points on the slabs; switch to "Ceiling" and pick a color; draw a wall that tees into the
first room's outer wall and check its floor color again; reload and check both rooms; press undo
once per step and check that each step reverses alone; "Same as all rooms" and one undo.

**`test(e2e): add the story baselines for the room finish section`:** the new and moved
baselines of "Baselines" above, with the Linux files taken from the CI run.

**Gate:** the full local gate, `scene-webgl`, `chromium`, and the story run. Read the CI job log of
the new journey for the word "flaky" before the merge.

## Records

All in pull request 1 except the last line. Each passes the `humanizer` skill, then
`pnpm knowledge:index`.

- **ADR-0298 (new, assigned to this plan):** write
  `docs/knowledge/decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record.md`
  from the draft below, with the frontmatter of the neighboring records (`type: decision`,
  `status: current`, `related` naming ADR-0056, ADR-0178, ADR-0190, ADR-0203, `sourceFiles` naming
  this plan and the files of cycles 1 to 6). Issue #1560 names the
  number that was reserved before, ADR-0253; ADR-0298 replaces it. `docs: record how a room's own floor and ceiling finish is stored`.
- **ADR-0203, amendment** (section "Room ids and the life of a record"): a record stays while a
  paint entry names it. A record that holds no field and that no entry names is removed, whichever
  command emptied it, unless another record would then take the room. The amendment replaces the
  sentence "A record whose last field is cleared is removed."
- **ADR-0056, amendment:** the two room surface kinds, and that a room surface shows the story's
  entry when it has none. The paint target of a selected room is amended in pull request 2.
- **Kernel specification** (`docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`, section
  5.6, point 7): the same exception as in ADR-0203.
- **Format specification** (`docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1):
  under RoomRecord, that a record may hold no field (a paint entry names it, or it holds a merged
  room that another record would otherwise take); under
  SurfaceTreatment, the two room key forms, that a room entry replaces the story entry for that
  room, that an entry whose record is missing is kept and ignored, and "schema version 19, revision
  7".
- **Finishes specification** (`docs/specs/2026-06-29-finishes-system.md`, line 36 and "Relationship
  to #205"): #205 gave one floor color per story; per-room finishes are #1560 and #1561.
- The design specification does not list the surface reference kinds, so it needs no edit. ADR-0298
  is the record that allows these three specification edits.
- Pull request 2: the ADR-0056 amendment on the paint target, and the user guide if one describes
  the old section by then (none does today).

Draft of ADR-0298:

```markdown
# ADR-0298: A room's own floor and ceiling finish is a paint entry keyed by its room record

## Status

Current. Decided with the plan `docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md` for
issues #1560 and #1561. Amends ADR-0056 and ADR-0203.

## Context

A floor finish and a ceiling finish were stored once per story, so every room on a story shared
them and the inspector had to refuse the edit on a story with more than one room. A plan of a real
house needs wood in one room and tile in the next. Room data binds to its room through a room record
(ADR-0203), which survives a wall that tees in, a stub, or a redrawn wall.

## Decision

Two surface kinds name a room's floor and a room's ceiling. Their entries live in the paint map
beside every other paint entry, under `room-floor:<room record id>` and
`room-ceiling:<room record id>`. The record id is the whole rest of the key. A room that has no
entry of its own shows the entry of its story (`floor:<floor id>` or `ceiling:<floor id>`), which
stays the default for every room.

The first finish on a room creates its record in the same command. A record stays while a paint
entry names it, and removing a room's last finish removes a record that holds nothing else. There is
one exception. When two rooms have merged, the record of one holds the merged room and the other is
set aside, ready to take the room as soon as the first is gone. An empty record therefore stays when
another would take its room, so that going back to the story finish never shows the finish of a room
that no longer exists.

The exception covers every command that can empty a record, the room commands included. Before this
record a room command removed a record with its last field, and the record that was set aside took
the merged room. With finishes, that let a cleared purpose change the floor of the room. Clearing
the last field of a merged room now leaves the room without that field. The values of the other
former room come back when the wall between them is drawn again.

The empty record stays after that wall is drawn again, and it can hold the room at a later merge.
The merged room then shows the story finish, while the other room's finish stays stored and returns
with the wall.

Wall commands never copy or remove a finish. The finish goes where the record goes. A divided room
keeps it on the part that keeps the record, and the other part shows the story finish. Two merged
rooms show the finish of the record that holds the merged room, and drawing the wall again gives
both finishes back. A room whose wall is deleted shows nothing until a new wall closes it.

A command built from a view that has not caught up with a room's new record is refused as a change
that does nothing. It would otherwise store a second record for the same room, and a finish that no
view shows.

The change is additive. `schemaRevision` goes up by one (version 19, revision 7), no stored value is
rewritten, and there is no migration step. A build from before the change keeps the entries and
shows the story finish.

A surface reference names a room by its scene id, because a room has no stored identity before its
first record. Only keys built from a record id are written to a document.

## Consequences

- Materials, the plan's room fills, asset collection, the strict check, and undo read room entries
  through the paint map they already read. One function decides which entry a surface shows.
- An entry can outlive its room (an unbound record, a removed story). It is kept and ignored, like
  a wall-face entry of a deleted wall, and an image it names stays in the saved file.
- A record can hold no field of its own.
- A ceiling finish has no depiction in the plan view.

## Alternatives considered

- Two fields on the room record. One owner for all room data and no entry without a record, but
  every reader of the paint map would need a second source.
- Keys built from the room's wall ids. They change on a stub or a redraw, which is the failure
  ADR-0203 removed.
- A copy of the finish for both parts of a divided room. It needs a second record made by a wall
  command, which ADR-0203 does not do for any other field.
- A `schemaVersion` step. Nothing stored changes, so a migration would have nothing to do.
```

## Risks

- **A room's id changes on its first finish.** Anything that holds a room id across a command can
  lose the room. The bridge follows the selection; cycle 13 covers the inspector; the journey covers
  the plan and the 3D view.
- **The first pick after a merge can surprise.** The merged room takes one of two finishes by the
  rule of ADR-0203, which weighs wall faces and not floor area. The name of the room behaves the
  same way.
- **The room commands still have one of the two gaps that the paint handlers close:** a stale target
  stores a second record that shows nowhere. It is outside this plan and worth an issue. The other
  gap, a merged room that showed the fields of the other former room when its last field was
  cleared, is closed by the correction of cycle 4.
- **An empty record can stay in a document for good.** A merged room that went back to the story
  finish keeps its empty record, also after the wall is drawn again. The record can hold the room
  at a later merge, so the merged room shows the story finish while the other room's finish stays
  stored and returns with the wall. Cycle 6 pins that such a record loads and saves.
- **Entries that no room uses accumulate** in long-lived plans, and each `tiled-image` one keeps its
  image in the saved file. Decision 6 accepts this; file a follow-up issue for a cleanup if the owner
  wants one.
- **Four issues of 0.6.0 raise the schema revision.** Cycle 6 says how the second to land renumbers.
- **The 2D fill map is rebuilt on every paint change.** It is one lookup per room of the active
  story; the identity pin in cycle 9 keeps unrelated renders from redrawing the plan.
- **A hand-made record id could equal another room's scene id.** The app's own ids never do, and
  decision 3 keeps a room without a record from reading the map under its own key, so the worst
  case is two surfaces that compare as the same selection.
