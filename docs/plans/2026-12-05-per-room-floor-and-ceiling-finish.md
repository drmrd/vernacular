# A floor and ceiling finish for one room: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`, as `CLAUDE.md` describes.

**Goal:** close issue #1276. One room can carry its own floor finish and its own ceiling finish.
The finish of the whole story stays as the default that every other room shows. The finish follows
its room through wall edits, saves with the document, and is applied or removed in one undo step.

**Spec:** issue #1276 (the six acceptance items), ADR-0056 (surface references, the paint map, the
paint target of a selection), ADR-0178 and ADR-0190 (schema revision, strict check), ADR-0203 (room
records and their binding). This plan drafts ADR-0253 (see "Records").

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

Line numbers below are as of `main` at `171e23c73`. The room records pull request will move some of
them, so every cycle also names the symbol.

## Open decisions

Each has a recommendation. The plan below is written for the recommended answer.

1. **Order against room records (issue #687).** The issue asks for a key that "binds the way room
   records do (ADR-0203)". Room records are not on `main` yet: room data is still keyed by the
   sorted wall ids of the room, and that key changes when a wall is split, gets a stub, or is
   redrawn. They are pull request 14 of `docs/plans/2026-11-19-geometric-kernel-and-first-arc-wall.md`
   (10 cycles, not started; its predecessor has merged).
   - **Recommended: build room records first, then this plan.** Acceptance item 4 (a wall split
     keeps the finish) then holds by construction, and the format gets one key form that never
     changes.
   - Alternative: ship now on the wall-id room key. Item 4 fails until room records land, and the
     room records migration then has to rewrite these paint keys and create a record for every room
     that has a finish and no other data. This plan does not cover that path.
2. **Where the finish is stored.**
   - **Recommended: as entries of the existing paint map**, under `room-floor:<record id>` and
     `room-ceiling:<record id>`. The issue words it this way ("new optional surface references"),
     and every reader of the paint map (materials, asset collection, the strict check, undo, and
     the image textures of #1272) works on the new entries without change. The cost: a room record
     must stay while a finish names it, which amends one rule of ADR-0203.
   - Alternative: two fields on the room record. Ownership is tidier and no key can outlive its
     record, but every reader of the paint map then needs a second source or a merged copy.
3. **Format step.** The caller's rule is that a format change needs a schema step and a decision
   record.
   - **Recommended: raise `schemaRevision` by one, with no migration function.** Paint keys are
     free strings in the schema already, an older document has no room keys and reads the same, and
     ADR-0178 says an additive change is a revision. An older build that opens a newer document
     keeps the keys, shows the story finish in those rooms, and says a newer build wrote the file.
   - Alternative: a `schemaVersion` step. It buys nothing, since no stored data is rewritten.
4. **A divided or merged room.** ADR-0203 gives the record to one part of a divided room and to
   the merged room from one of the two records.
   - **Recommended: the finish follows the record, exactly as the room name does.** The part
     without the record shows the story finish. One rule for all room data.
   - Alternative: copy the finish to both parts on a divide. It needs a second record made by a
     wall command, which ADR-0203 does not do for any other field.
5. **What the inspector edits when a room is selected.**
   - **Recommended: "This room" by default**, with a switch to "All rooms on this floor". Changing
     the story finish leaves a room with its own finish alone, and the section says so.
   - Alternative: keep the story as the default target and make "This room" the opt-in. A user who
     selects a room and picks a color would then repaint every room, which is the defect the issue
     reports.

## What the user sees when this lands

Selecting a room shows a "Finish" section with two switches: "Applies to" ("This room", "All rooms
on this floor") and "Surface" ("Floor", "Ceiling"). "This room" is chosen when a room is selected.
A color, finish, or pattern picked there changes that room only: its fill in the plan and its slab
or ceiling in the 3D view. Every other room keeps what it had. A room with no finish of its own
shows the story finish, and the section says "This room uses the finish of all rooms on this
floor." A room with its own finish shows a "Use the finish of all rooms" button, which removes the
room's finish. Applying and removing are one undo step each. Clicking a room's slab or ceiling in
the 3D view, or the room in the plan, makes that room's surface the paint target. The note "Per-room
floor and ceiling finishes are not available yet" goes away. A room keeps its finish when one of
its walls is split, gets a stub, or is deleted and drawn again. A plan saved before this change
opens with the same floors.

Acceptance items of the issue and the cycles that close them:

| Acceptance item                                                    | Cycles             |
| ------------------------------------------------------------------ | ------------------ |
| 1. Two rooms, two floor finishes, independent, in 2D and 3D        | 3, 7, 8, 9, 10, 14 |
| 2. The same for ceilings (3D only; see decision 9)                 | 3, 7, 8, 12        |
| 3. A room with no finish shows the story finish                    | 2, 7, 9            |
| 4. Splitting a wall that leaves the room intact keeps its finish   | 5                  |
| 5. Save and reload keep each finish; older documents look the same | 6, 14              |
| 6. Apply and remove are one undo step each                         | 3, 4, 13, 14       |
| Clicking a room's floor or ceiling targets that room's surface     | 8, 11              |

## Global constraints

- Layer rules (`ARCHITECTURE.md`, `.claude/rules.md`): `core/` imports no React, no 3D library, no
  DOM. `engine/` is the only importer of the 3D library and imports only `core/`. `editor/` imports
  `core`, `session`, `bridge`. Every mutation is a command passed to `dispatch`; no component
  writes to the project.
- No new runtime dependency. Wall-face keys, `floor:<floorId>`, and `ceiling:<floorId>` keep their
  form and meaning. No stored paint entry is rewritten.
- A room key is only ever stored with a record id. The id of a room that has no record is never
  written to the document.
- `pnpm rgb:audit` counts `test:` then `feat:` or `fix:` then `refactor:` (an empty marker when the
  review finds nothing). It does not count `test(e2e):`, `docs:`, or `build:`. Every product cycle
  starts with a unit or component test.
- The test author does not read implementation bodies; the implementer does not read test files. A
  RED that changes a public name, a union, or a shared field greps every construction site, updates
  the tests, fixtures, and stories that use it, and runs `pnpm typecheck`. If GREEN finds a case
  the cycle did not name, the implementer stops and reports.
- Each cycle lists the files that may change. "Its test" means the `.test.ts` or `.test.tsx` beside
  the source file. An agent that needs another file stops and reports. No agent runs `git stash`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers
  outside tests, stories, registries, and config. New editor parts go in the sibling files the
  cycles name, not into `editor/shell/inspector.tsx`, `editor/plan/plan-view.tsx`, or
  `editor/plan/draw-plan.ts` beyond the lines a cycle states.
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

Five inputs the issue does not name and a user will meet. Each is pinned by a test in the cycle
that owns the code.

1. **A second apply from a view that has not caught up.** The first finish on a room creates its
   record and changes the room's id. A command built from the old id must not create a second
   record or paint another room. Pinned in cycles 3 and 13.
2. **Removing the wall between two rooms that each have their own floor finish.** The merged room
   shows the finish of the record ADR-0203 binds; the other record and its entry stay stored;
   one undo gives both rooms their finishes back. Pinned in cycle 5.
3. **Removing a story whose rooms have finishes.** Nothing throws, entries that no room uses are
   ignored, and undo restores every room's finish. Pinned in cycle 5.
4. **A room key whose record does not exist** (a file edited by hand, or one a newer build wrote).
   The document loads and passes the strict check, the room shows the story finish, and the key is
   still there after a save. Pinned in cycle 6.
5. **A room inside a room, and a room with a custom outline.** The ring-shaped room and the room
   in its hole each show their own finish in 2D and 3D, on their own outlines. Pinned in cycles 8
   and 9.

## Decisions this plan makes

1. The new references, in `core/model/paint.ts`:

   ```ts
   export type RoomSurfaceKind = 'room-floor' | 'room-ceiling'
   export interface RoomSurfaceRef {
     kind: RoomSurfaceKind
     floorId: string // the story, so the default is found from the reference alone
     roomId: string // the room's scene id; every room has one
     roomRecordId?: string // absent until the room has a record
   }
   export type SurfaceRef =
     | { kind: 'wall-face'; wallId: string; side: 'left' | 'right'; region?: string }
     | { kind: 'floor'; floorId: string }
     | { kind: 'ceiling'; floorId: string }
     | RoomSurfaceRef
   ```

   A reference names the room by its scene id because a room has no stored identity until its first
   record. `roomSurfaceRef(kind, room)` builds one from a room node.

2. Keys: `surfaceKey(ref)` gives `room-floor:<roomRecordId>` or `room-ceiling:<roomRecordId>`, and
   `<kind>:<roomId>` for a room without a record. The second form exists so that two rooms without
   records still compare as different surfaces in the selection store and the material cache. Only
   the first form is stored. The record id is the whole remainder of the key; no code parses a key.
3. `shownSurfaceKey(paint, ref)` is the single rule for the default: a room reference that has a
   record id and an entry gives its own key; any other room reference gives the story key
   (`floor:<floorId>` or `ceiling:<floorId>`); every other reference gives `surfaceKey(ref)`. A
   room without a record never reads the map under its own key. `resolveSurfacePaint(project, ref)`
   returns the shown entry; the new `ownSurfacePaint(project, ref)` returns only the surface's own.
4. No new command type. `paint/assign` and `paint/clear` gain one optional field each
   (`room?: RoomTarget`, `roomRecordId?: string`). The creators `assignSurfaceTreatment`,
   `assignSurfacePaint`, and `clearSurfacePaint` fill them in for a room reference, so the color,
   finish, and pattern pickers dispatch what they dispatch today.
5. Assigning to a room with no record creates the record inside the same command (no name, no
   other field), with the id fixed when the command is created so redo gives the same id. Clearing
   a room's last finish removes a record that holds nothing else. The room commands keep a record
   that a finish names, even when its last field is cleared. A wall command never copies or removes
   a finish.
6. An entry that no room uses (its record is unbound, or its story was removed) stays in the map
   and shows nowhere, the way a wall-face entry of a deleted wall does today. Cleaning these up is
   not part of this plan.
7. Format: `schemaRevision` goes up by one, taking the next free number at the time cycle 6
   starts. The schema's `paint` description lists the five key forms. No migration function and no
   change to any stored value.
8. 2D: each room's fill takes the tint of the floor finish it shows. `DrawPlanOptions.roomFillColor`
   becomes `roomFillColors: ReadonlyMap<string, string>` (room id to hex).
9. A ceiling finish has no 2D depiction, as ADR-0056 already records. Acceptance item 2 is met in
   the 3D view and the inspector.
10. Selecting a room makes that room's floor the paint target. An active surface of the same room
    is kept. An active room surface whose room id no longer exists (the room just got or lost its
    record) carries its kind to the selected room, so "Ceiling" stays chosen across the first
    ceiling color.
11. The Paint panel component keeps its two story rows. It is not mounted in the shell today
    (cycle 12 checks), so it gets no per-room rows; its editor already works on whatever surface is
    active.
12. The plan exporter does not tint room fills from paint today and does not start to here.
13. Labels: section "Finish"; switch "Applies to" with "This room" and "All rooms on this floor";
    hint "This room uses the finish of all rooms on this floor."; hint for the story scope "Rooms
    with their own finish keep it."; button "Use the finish of all rooms".

## Dependencies and gates outside this plan

**Room records (issue #687): a hard gate.** This plan starts when that pull request is on `main`.
It consumes these names from it, as its plan states them:

```ts
// core/model/types.ts
Project.roomRecords?: RoomRecord[] // RoomRecord { id; floorId?; boundary; anchor? } plus the room fields
// core/scene/scene-graph.ts
RoomSceneNode.recordId?: string // room ids are `room:record:<id>` or `room:faces:<faces>`
// core/commands/handlers/room-commands.ts
interface RoomTarget { readonly roomId: string; readonly recordId: string }
function roomTarget(room: { readonly id: string; readonly recordId?: string }): RoomTarget
// core/commands/room-record-binding.ts
function withRoomRecordBinding<P>(handler: CommandHandler<Project, P>): CommandHandler<Project, P>
const ROOM_RECORD_ID_PREFIX = 'room:record:'
```

**Preflight (before cycle 1, no commit unless the plan needs an edit).** Read the landed code and
note four things: (a) the function the room commands use to create a record from a `RoomTarget`;
(b) the test that decides a record is empty and can be removed; (c) how the inspector keeps a room
selected when its id changes; (d) whether the room command handlers are registered through
`withRoomRecordBinding`. If a name above differs, correct this plan in one `docs:` commit first.

**Image textures (issue #1272): not a gate.** Solid colors and patterns per room need nothing from
it. Three things do depend on it:

- Choosing an image texture for one room needs its texture picker and its `tiled-image` treatment.
  Once both plans are on `main`, the picker in `editor/plan/room-finish-section.tsx` receives the
  reference of the chosen scope like the other pickers, and nothing else is needed: its
  `paintAssignments(paint)` and `collectReferencedAssets(project)` read the paint map by key, so a
  room entry is covered.
- The default must also hold for images. Its material provider looks up `images` and `placement`
  by surface key; for a room reference that lookup has to go through `shownSurfaceKey`. Whichever
  plan lands second makes that edit (cycle 7 here names it).
- Its `surfaceRefsByRole(graph)` holds one floor and one ceiling reference per story. After cycle 8
  it holds one per room. Whichever plan lands second makes that edit.

Shared edit sites, so the second plan to land rebases them: `core/model/paint.ts`,
`engine/materials/surface-material-provider.ts`, `engine/scene/room-builder.ts`,
`editor/plan/room-finish-section.tsx`, `app/harness-paint.ts`, and the schema revision number. The
image textures plan keeps its interim texture path "until #1276 and #1277 land"; this plan is the
first of those two.

**Interior wall finishes (#378) and the finishes epic (#208).** No dependency in either direction.
Wall-face references are untouched. When this lands, the epic's checklist gets a line for #1276.

## Baselines

- Must not move: `scene-adjacent-rooms-webgl.png`, `scene-shell-painted-webgl.png`, the
  finish-contrast and color-accuracy gates (story keys resolve as before), and the plan view
  baselines.
- New: `scene-adjacent-rooms-finishes-webgl.png` (cycle 10) and the story baselines of the new
  `Editor/RoomFinishSection` stories (cycle 14; the Linux ones come from the CI run).
- Move on purpose: the existing `Editor/RoomFinishSection` story baselines (new label, new switch,
  the multi-room note story is deleted).

## Order

| Pull request | Branch                                     | Cycles  | Lands                                             |
| ------------ | ------------------------------------------ | ------- | ------------------------------------------------- |
| 1            | `feat/room-floor-and-ceiling-finish-model` | 1 to 6  | model, commands, format, records; no UI change    |
| 2            | `feat/room-floor-and-ceiling-finish-views` | 7 to 14 | 3D, 2D, inspector, stories, journey; closes #1276 |

Pull request 1 is safe alone: nothing creates a room entry until pull request 2. If both are ready
together they may land as one.

---

## Pull request 1: model, commands, and format

### Cycle 1: a room's floor and ceiling are surfaces with their own keys

**Files:** `core/model/paint.ts`, its test, `core/index.ts`, and any file `pnpm typecheck` names
for a switch over `SurfaceRef['kind']` that no longer covers every kind. In those files the new
kinds take the branch `floor` and `ceiling` take today; nothing else changes.

**Interfaces (produced):**

```ts
export function roomSurfaceRef(
  kind: RoomSurfaceKind,
  room: { readonly id: string; readonly floorId: string; readonly recordId?: string },
): RoomSurfaceRef
export function roomSurfaceKey(kind: RoomSurfaceKind, roomRecordId: string): string
export function isRoomSurface(ref: SurfaceRef): ref is RoomSurfaceRef
export function storySurfaceOf(ref: RoomSurfaceRef): SurfaceRef
```

**RED** (`core/model/paint.test.ts`):

- `roomSurfaceRef('room-floor', { id: 'room:record:r1', floorId: 'f1', recordId: 'r1' })` equals
  `{ kind: 'room-floor', floorId: 'f1', roomId: 'room:record:r1', roomRecordId: 'r1' }`. Without
  `recordId` the result has no `roomRecordId` property.
- `surfaceKey` of that reference is `'room-floor:r1'`; of the ceiling one, `'room-ceiling:r1'`.
- For a room `{ id: 'room:faces:x', floorId: 'f1' }` the key is `'room-floor:room:faces:x'`. Two
  rooms without records give different keys, and one room's floor and ceiling give different keys.
- `roomSurfaceKey('room-floor', 'a|b:c')` is `'room-floor:a|b:c'` (the id is kept whole).
- `isRoomSurface` is true for both new kinds and false for `wall-face`, `floor`, and `ceiling`.
- `storySurfaceOf` gives `{ kind: 'floor', floorId: 'f1' }` for a room floor and
  `{ kind: 'ceiling', floorId: 'f1' }` for a room ceiling.
- Pin: `floor:f1`, `ceiling:f1`, `wall-face:w1:left`, and the region form are unchanged.

**GREEN:** the types of decision 1 and the four functions.

**Commits:** `test: name a room's floor and ceiling as paint surfaces`,
`feat: add surface references for a room's floor and ceiling`, `refactor: ...` or an empty marker.

### Cycle 2: a room surface shows its own finish, or the story's

**Files:** `core/paint/room-finish.ts` (new), its test, `core/paint/resolve-surface-paint.ts`, its
test, `core/index.ts`.

**Interfaces (produced):**

```ts
// core/paint/room-finish.ts
export type PaintMap = Readonly<Record<string, SurfaceTreatment>>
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
- No paint map: the key is `'floor:f1'`, resolve is `undefined`.
- Paint `{ 'floor:f1': B, 'ceiling:f1': C }`: the room ceiling resolves to `C`, never `B`.
- Paint `{ 'room-floor:r1': A, 'ceiling:f1': C }`: the room's ceiling resolves to `C` (a floor
  finish gives the ceiling nothing).
- A reference with no `roomRecordId`, and a map that holds an entry under that reference's own
  `surfaceKey`: the shown key is still the story key.
- For a wall face, a story floor, and a story ceiling, `shownSurfaceKey` equals `surfaceKey`, and
  the existing cases of `resolve-surface-paint.test.ts` pass unchanged.

**GREEN:** decision 3.

**Commits:** `test: show the story finish in a room that has none of its own`,
`feat: resolve the finish a room surface shows`, `refactor: ...`.

### Cycle 3: applying a finish to one room

**Files:** `core/commands/handlers/paint-commands.ts`, its test,
`core/commands/handlers/room-finish-record.ts` (new, the record steps the paint handlers call),
`core/commands/handlers/room-commands.ts` (only to export the function of preflight item (a); a
move with no change), `core/commands/room-finish-commands.test.ts` (new, through the dispatcher
with undo), `core/commands/testing/project-command-samples.ts` (one sample of the room form),
`core/index.ts`.

**Interfaces (produced):**

```ts
export interface AssignSurfaceTreatmentParams {
  key: string
  treatment: SurfaceTreatment
  /** For a room's own floor or ceiling: the room, and the record the finish belongs to. */
  room?: RoomTarget
}
```

**RED** (the test project is two rooms that share one wall, built with `createWall`; room nodes
come from `deriveSceneGraph`):

- For a reference with `roomRecordId: 'r1'`, `assignSurfaceTreatment(ref, t)` has type
  `'paint/assign'` and params `{ key: 'room-floor:r1', treatment: t, room: { roomId: ref.roomId,
recordId: 'r1' } }`.
- For a reference with no record, `params.room.recordId` is a non-empty string,
  `params.key` equals `roomSurfaceKey('room-floor', params.room.recordId)`, and two calls give two
  different ids.
- For a wall face, a story floor, and a story ceiling, the params have no `room` property.
- Dispatching on the left room (no record): `roomRecords` holds exactly one record, with the
  command's id and the story's id and no name, purpose, period, style, ceiling height, or outline;
  `paint[key]` is `t`; the left room node now has that `recordId` and the right one has none;
  `resolveSurfacePaint` gives `t` for the left room's floor and `undefined` for the right room's.
- One `undo()` returns `paint` and `roomRecords` to their values before, and the left room to its
  former id. `redo()` gives the same record id and the same key again.
- A room that already has a record (named first): the command adds no record, keeps the name, and
  uses that record's id.
- A floor finish and then a ceiling finish on one room: two entries, one record.
- A story-wide assign creates no record.
- Review focus 1: a command whose `room.roomId` names no room and whose `room.recordId` names no
  record writes no entry and creates no record.

**GREEN:** the creator fills `room` with `roomTarget({ id: ref.roomId, recordId: ref.roomRecordId })`
for a room reference. The handler, when `room` is present, makes sure the record exists (preflight
item (a)) before it writes the entry, and returns without writing when it cannot. Both slices are
reassigned whole so one undo restores both. Register the handler the way the room commands are
registered (preflight item (d)).

**Commits:** `test: apply a floor or ceiling finish to one room in one undo step`,
`feat: create the room record when a room gets its own finish`, `refactor: ...`.

### Cycle 4: removing a room's finish, and keeping a record a finish names

**Files:** `core/commands/handlers/paint-commands.ts`, its test,
`core/commands/handlers/room-finish-record.ts`, `core/commands/handlers/room-commands.ts` (the
empty-record test of preflight item (b)), its test, `core/paint/room-finish.ts`, its test,
`core/commands/room-finish-commands.test.ts`, `core/index.ts`.

**Interfaces (produced):**

```ts
export interface ClearSurfacePaintParams {
  key: string
  /** For a room's own floor or ceiling: the record to remove when nothing else uses it. */
  roomRecordId?: string
}
export function roomRecordHasFinish(paint: PaintMap | undefined, recordId: string): boolean
```

**RED:**

- `clearSurfacePaint` of a room reference with record `r1` has params
  `{ key: 'room-floor:r1', roomRecordId: 'r1' }`. For a room with no record the params have no
  `roomRecordId`, and dispatching the command changes neither `paint` nor `roomRecords`.
- Assign a floor finish to a room with no record, then clear it: `paint` and `roomRecords` are as
  they were before the assign and the room has its former id. One `undo()` brings back the entry
  and the record with the same id.
- A room with a floor and a ceiling finish: clearing the floor keeps the record and the ceiling
  entry.
- A named room with a finish: clearing the finish keeps the record and the name.
- A named room with a finish: clearing the name (its last field) keeps the record, and the room
  still shows its finish. Clearing the finish after that removes the record.
- `roomRecordHasFinish({ 'room-ceiling:r1': t }, 'r1')` is true; with `{ 'floor:f1': t }` it is
  false; with `undefined` it is false; record `'r'` does not match the key `'room-floor:r1'`.

**GREEN:** the clear handler removes the entry, then removes the record when it has no field and
`roomRecordHasFinish` is false. The empty-record test of the room commands also asks
`roomRecordHasFinish`.

**Commits:** `test: remove a room's finish in one undo step and keep its record while in use`,
`feat: remove a room's finish and the record it leaves empty`, `refactor: ...`.

### Cycle 5: the finish follows its room through wall edits

**Files:** `core/commands/room-finish-binding.test.ts` (new). Source only if a row fails:
`core/commands/handlers/room-finish-record.ts`, `core/commands/room-record-binding.ts`.

**RED** (each row runs the commands the editor dispatches for that edit, on the two-room project
with the left room holding its own floor and ceiling finish and the story holding another):

- A new wall that tees into one wall of the left room from outside (the wall is split): the left
  room shows its own floor and ceiling; the right room shows the story's.
- A stub wall that ends inside the left room: the same.
- A closet walled off inside the left room, away from its anchor: the main part keeps the finish;
  the closet shows the story's.
- A partition across the left room: the part that holds the anchor keeps the finish; the other
  part shows the story's.
- One wall of the left room deleted, then drawn again: the finish is back on the room, and the
  entry stayed in `paint` while the room was open.
- A wall endpoint moved so the room changes size but stays a room: the finish stays.
- Review focus 2: both rooms have their own floor finish and the shared wall is removed. The
  merged room shows the finish of the record that binds to it, both entries and both records are
  still stored, and one `undo()` gives each room its own finish again.
- Review focus 3: the story is removed. `deriveSceneGraph` does not throw and the project passes
  the strict check; `undo()` restores every room's finish.
- Property test: after splitting any one wall of the plan at any point along it, every room that
  had its own floor finish still shows it.

**GREEN:** none expected, since the binding step of ADR-0203 does the work. A failing row gets a
`fix:` in the listed files, or a stop and report if the cause is in the binding rule.

**Commits:** `test: keep a room's finish through splits, stubs, redraws, and merges`, then
`fix: ...` only if needed, then `refactor: ...` or an empty marker.

### Cycle 6: the format carries room finishes

**Files:** `core/model/factories.ts` (`CURRENT_SCHEMA_REVISION`), the source of the `paint`
description that `pnpm schema:generate` reads, generated files
(`schema/<version>/revision-<n>/vernacular.schema.json`, `core/model/known-keys.json`,
`core/format/generated/*`), `tests/format/schema-drift.test.ts` (the reminder case),
`tests/format/room-finish-keys.test.ts` (new), `tests/fixtures/projects/room-finishes.vernacular.json`
(new, written by the test's own commands and committed).

**RED:**

- A project built by commands (two rooms; story floor solid; left room floor a pattern and
  ceiling solid) encodes, passes the strict check, and decodes to an equal project. The encoded
  document carries the new revision number.
- The same plan saved at the previous revision with no room entries decodes to the same `paint`,
  and every room shows the story floor (older documents show the same floors).
- A document at the previous revision that already holds a `room-floor:<record id>` entry for an
  existing record passes the strict check and shows that finish.
- Review focus 4: an entry `room-floor:ghost` with no such record. The document loads and passes
  the strict check, every room shows the story finish, and the entry is present after encoding.
- The paint repair of ADR-0190 treats an entry under a room key as it treats any other paint entry.
- The reminder case of `schema-drift.test.ts` names the new revision.
- If the image textures plan is on `main`: `collectReferencedAssets` includes the texture of a
  `tiled-image` entry stored under a room key.

**GREEN:** raise the revision by one, change the `paint` description to the text below, and run
`pnpm schema:generate`.

```text
Surface paint assignments. Keys: wall-face:<wallId>:<side>[:<region>], floor:<floorId>, ceiling:<floorId>, room-floor:<roomRecordId>, room-ceiling:<roomRecordId>. A room entry replaces the floor or ceiling entry of its story for that room. Absent means none.
```

**Gate:** `pnpm schema:check` passes; the version fixture tests pass with no fixture edited.

**Commits:** `test: store and reload a room's floor and ceiling finish`,
`feat: raise the schema revision for a room's own floor and ceiling finish`,
`build: regenerate the schema and validators for room finish keys`, `refactor: ...`.

Pull request 1 also carries the records listed under "Records" (the decision record lands with
the format change).

---

## Pull request 2: views and controls

### Cycle 7: 3D materials read the finish a surface shows

**Files:** `engine/materials/surface-material-provider.ts`, its test.

**RED** (roles are the ones the room builder passes today: the slab's top role and `'base'`):

- Paint `{ 'floor:f1': red, 'room-floor:r1': blue }`: the material for the floor of the room with
  record `r1` is blue; for the floor of a room with no record it is red.
- Two rooms without their own finish get the same material instance (one material per shown key);
  the room with its own gets another.
- The same three cases for ceilings with `ceiling:f1` and `room-ceiling:r1`.
- No paint: a room reference gets the neutral material of its role, the same instance a story
  reference gets today.
- A pattern entry under a room key gives the same parameters as that entry under a story key.
- If the image textures plan is on `main`: a room without its own finish gets the story's image and
  placement; a room with its own `tiled-image` gets its own.

**GREEN:** `material(role, ref)` looks up and caches by `shownSurfaceKey(this.paint, ref)`. With
image textures on `main`, `images` and `placement` use the same key.

**Commits:** `test: give each room the material of the finish it shows`,
`feat: resolve 3D materials through the shown finish`, `refactor: ...`.

### Cycle 8: each room's slab and ceiling carry the room's surface

**Files:** `engine/scene/room-builder.ts` (the two reference lines, 183 and 215), its test,
`engine/scene/pick-scene.test.ts`, `bridge/react/scene-selection-paint-target.test.ts`, and
`core/scene/surface-roles.ts` with its test if the image textures plan has added it.

**RED:**

- The slab's `userData.surface` equals `roomSurfaceRef('room-floor', node)` and the ceiling's
  equals `roomSurfaceRef('room-ceiling', node)`, for a node with a `recordId` and for one without.
- With the provider of cycle 7, two room shells on one story have different top materials when one
  room has its own floor finish. The slab's side and bottom sections stay neutral.
- `pickScene` on the left room's slab returns that room's entity id and its `room-floor`
  reference; a hit on its ceiling from inside returns its `room-ceiling` reference.
- Review focus 5: a ring-shaped room node (one hole) and the room in its hole. Each mesh carries
  its own room's reference, and the two top materials differ when the finishes differ.
- `scene-selection-paint-target.test.ts`: a click on a slab makes the room surface active.

**GREEN:** build both references with `roomSurfaceRef`. `buildSlabMesh` and `buildCeilingMesh` keep
their signatures.

**Gate:** `scene-webgl` passes with no baseline moved.

**Commits:** `test: pick one room's floor or ceiling in the 3D view`,
`feat: give each room's slab and ceiling its own surface`, `refactor: ...`.

### Cycle 9: the plan fills each room with the floor finish it shows

**Files:** `editor/plan/use-room-fill-colors.ts` (new; replaces `useFloorFillColor` in
`use-surface-paint-layer.ts`, which loses it), its test, `editor/plan/draw-plan.ts` (the option
at line 118 and `drawRooms` at line 312), `editor/plan/plan-scene.ts`, `editor/plan/plan-view.tsx`
(lines 132, 160, 434 to 436), and the tests that name the old option: `draw-plan.test.ts`,
`plan-scene.test.ts`, `plan-scene-wall-graph.test.ts`.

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
takes the tint with the function `core/model/paint.ts` exports for it.

**Commits:** `test: fill each room in the plan with the floor finish it shows`,
`feat: tint room fills per room`, `refactor: ...`.

### Cycle 10: a harness scene with one finished room

**Files:** `bridge/react/adjacent-rooms-fixture.ts`, its test, `bridge/react/harness-fixtures.ts`,
its test, `app/harness-paint.ts`, its test, `e2e/tests/scene-visual-regression.spec.ts`, the new
baseline.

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

**Files:** `editor/paint/entity-surface.ts`, its test, `editor/paint/use-entity-surface-bridge.test.tsx`,
`editor/paint/paint-panel.test.tsx` (one added case, no source change).

**RED:**

- One room selected, no active surface: `{ kind: 'select', surface: roomSurfaceRef('room-floor', room) }`.
- The active surface is that room's floor or ceiling: `{ kind: 'keep' }`.
- The active surface is the story floor, or another room's surface: the selected room's floor is
  selected.
- The active surface is a `room-ceiling` whose `roomId` is not among the rooms: the selected
  room's ceiling is selected (decision 10). The same for `room-floor`.
- Wall and other selections behave as today (pins).
- Paint panel: with a room surface active, the editor shows and its color pick dispatches a
  `paint/assign` whose params carry `room`; neither story row is pressed.

**GREEN:** the rule of decision 10 in `roomPaintTarget`.

**Commits:** `test: make the selected room's own floor the paint target`,
`feat: target the room's surface when a room is selected`, `refactor: ...`.

### Cycle 12: the inspector edits this room or all rooms

**Files:** `editor/plan/room-finish-section.tsx`, its test, its stories,
`editor/plan/room-finish-scope.tsx` (new, the "Applies to" switch and the scope hints), its test,
`editor/shell/inspector.tsx` (the props at lines 341 to 346; `roomsSharingFloor` at line 104 is
deleted), `editor/shell/inspector-test-support.tsx` if it builds the section.

**Interfaces (produced):**

```ts
interface RoomFinishSectionProps {
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId'>
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined // the shown finish
  ownTreatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: Command) => void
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
  uses the finish of all rooms on this floor." A room with its own shows its own and no hint.
- In the story scope the hint is "Rooms with their own finish keep it."
- The pattern picker shows for a floor in both scopes and not for a ceiling.
- The note about per-room finishes not being available, the `roomsOnFloor` prop, and their test
  cases and story are deleted. A story with five rooms shows the controls.
- Stories: this room with its own floor finish; this room using the story finish; all rooms;
  ceiling in this room.
- First check that no shell file mounts the Paint panel (`grep -rn "paint-panel'" editor app`
  finds only tests and stories). If one does, stop and report, since decision 11 assumes none.

**GREEN:** scope and kind come from the active surface; the edited reference is
`roomSurfaceRef(...)` or the story reference. The inspector passes the room node,
`resolveSurfacePaint`, and `ownSurfacePaint`. With image textures on `main`, the texture picker
receives the same edited reference.

**Commits:** `test: choose between this room and all rooms in the finish section`,
`feat: edit one room's floor and ceiling finish in the inspector`, `refactor: ...`.

### Cycle 13: back to the story finish, with the room still selected

**Files:** `editor/plan/room-finish-section.tsx`, its test, its stories,
`editor/paint/use-room-finish-dispatch.ts` (new), its test, `editor/shell/inspector.tsx` (one
line to pass the wrapped dispatch), `editor/shell/inspector-room-finish.test.tsx` (new, with a
real session).

**Interfaces (produced):**

```ts
/** Dispatches the command, then keeps the same room selected when the command changed its id. */
export function useRoomFinishDispatch(
  room: RoomSceneNode,
  dispatch: (command: Command) => void,
): (command: Command) => void
```

**RED:**

- In "This room", a room with its own finish for the shown surface has a button "Use the finish
  of all rooms". A click dispatches one `paint/clear` with that room key. The button is absent in
  the story scope and for a room with no finish of its own on that surface.
- With a real session and the left room (no record) selected: after a color pick the finish
  section still shows, "This room" is still chosen, and `roomRecords` has one record. A second
  pick changes the same entry and adds no record (review focus 1).
- With "Ceiling" chosen first, the first ceiling color leaves "Ceiling" chosen.
- After "Use the finish of all rooms" the section still shows for the same room, `roomRecords`
  is empty again, and the picker shows the story's color.
- `undo()` after an apply and `undo()` after a removal each leave the same room selected.
- Story: this room with its own finish, showing the button.

**GREEN:** after the dispatch, when the selected room's id is no longer in the scene graph, select
the room that carries the command's record id, or else the room on the same story whose outline
equals the former one. Use the helper of preflight item (c) if the room records pull request added
one. The bridge rule of cycle 11 then moves the active surface.

**Commits:** `test: return a room to the story finish and keep it selected`,
`feat: remove a room's own finish from the inspector`, `refactor: ...`.

### Cycle 14: the journey and the story baselines

**Files:** `e2e/tests/journeys/room-floor-and-ceiling-finish.spec.ts` (new), the journey list the
coverage part of `pnpm integration:audit` reads, the story snapshot directories.

**`test(e2e): finish one room and leave its neighbor alone`:** draw two rooms that share a wall;
select the first and pick a floor color; the plan pixel at the first room's center has the new
color and the pixel at the second room's center does not change; open the 3D view and check the
same two points on the slabs; switch to "Ceiling" and pick a color; draw a wall that tees into the
first room's outer wall and check its floor color again; reload and check both rooms; press undo
once per step and check that each step reverses alone; "Use the finish of all rooms" and one undo.

**`test(e2e): add the story baselines for the room finish section`:** the new and moved
baselines of "Baselines" above, with the Linux files taken from the CI run.

**Gate:** the full local gate, `scene-webgl`, `chromium`, and the story run. Read the CI job log of
the new journey for the word "flaky" before the merge.

## Records

All in pull request 1 except the last line. Each passes the `humanizer` skill, then
`pnpm knowledge:index`.

- **ADR-0253 (new, reserved for this plan):** write
  `docs/knowledge/decisions/ADR-0253-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record.md`
  from the draft below, with the frontmatter of the neighboring records (`type: decision`,
  `status: current`, `related` naming ADR-0056, ADR-0178, ADR-0190, ADR-0203, `sourceFiles` naming
  this plan and the files of cycles 1 to 6). Check that 0253 is still free before writing.
  `docs: record how a room's own floor and ceiling finish is stored`.
- **ADR-0203, amendment:** a record stays while a paint entry names it, and removing a room's last
  finish removes a record that holds nothing else.
- **ADR-0056, amendment:** the two room surface kinds; a selected room's own floor is the paint
  target; a room surface shows the story's entry when it has none.
- **Format specification** (`docs/specs/2026-06-10-vernacular-floor-plan-format.md`, sections 4.1
  and 4.2): the five paint key forms, the rule that a room entry replaces the story entry for that
  room, and that an entry whose record is missing is kept and ignored.
- **Finishes specification** (`docs/specs/2026-06-29-finishes-system.md`, lines 36 and 97): the
  closed issue it cites gave one floor color per story; per-room finishes are #1276.
- **Design specification:** if its data model section lists the surface reference kinds, add the
  two. ADR-0253 is the record that allows these three specification edits.
- Pull request 2: the user guide or `README` text on finishes, if one describes the old section.

Draft of ADR-0253:

```markdown
# ADR-0253: A room's own floor and ceiling finish is a paint entry keyed by its room record

## Status

Current. Decided with the plan `docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md` for
issue #1276. Amends ADR-0056 and ADR-0203.

## Context

A floor finish and a ceiling finish were stored once per story, so every room on a story shared
them and the inspector had to refuse the edit on a story with more than one room. A plan of a real
house needs wood in one room and tile in the next. Room data now binds to its room through a room
record (ADR-0203), which survives a split, a stub, or a redrawn wall.

## Decision

Two surface kinds name a room's floor and a room's ceiling. Their entries live in the paint map
beside every other paint entry, under `room-floor:<room record id>` and
`room-ceiling:<room record id>`. A room that has no entry of its own shows the entry of its story
(`floor:<floor id>` or `ceiling:<floor id>`), which stays the default for every room.

The first finish on a room creates its record in the same command. A record stays while a paint
entry names it, and removing a room's last finish removes a record that holds nothing else. Wall
commands never copy or remove a finish: when a room is divided or two rooms merge, the finish goes
where the record goes.

The change is additive. `schemaRevision` goes up by one, no stored value is rewritten, and there is
no migration step. A build from before the change keeps the entries and shows the story finish.

A surface reference names a room by its scene id, because a room has no stored identity before its
first record. Only keys built from a record id are written to a document.

## Consequences

- Materials, the plan's room fills, asset collection, the strict check, and undo read room entries
  through the paint map they already read. One function decides which entry a surface shows.
- An entry can outlive its room (an unbound record, a removed story). It is kept and ignored, like
  a wall-face entry of a deleted wall.
- The part of a divided room that does not keep the record returns to the story finish.
- A ceiling finish has no depiction in the plan view.

## Alternatives considered

- Two fields on the room record. One owner for all room data and no entry without a record, but
  every reader of the paint map would need a second source.
- Keys built from the room's wall ids. They change on a split, a stub, or a redraw, which is the
  failure ADR-0203 removed.
- A `schemaVersion` step. Nothing stored changes, so a migration would have nothing to do.
```

## Risks

- **The room records pull request lands with other names or rules than its plan states.** The
  preflight catches names. If it does not remove empty records, or does not change a room's id
  when a record is created, cycles 3, 4, 11, and 13 lose cases; stop and amend this plan.
- **A room's id changes on its first finish.** Anything that holds a room id across a command can
  lose the room. Cycle 13 covers the inspector; the journey covers the plan and the 3D view.
- **Entries that no room uses accumulate** in long-lived plans, and with image textures each one
  keeps its image in the saved file. Decision 6 accepts this; file a follow-up issue for a cleanup
  if the owner wants one.
- **Both this plan and the image textures plan raise the revision and edit the same five files.**
  The second to land rebases and takes the next number; neither depends on the other's number.
- **The 2D fill map is rebuilt on every paint change.** It is one lookup per room of the active
  story; the identity pin in cycle 9 keeps unrelated renders from redrawing the plan.
- **A hand-made record id could equal another room's scene id.** The app's own ids never do, and
  decision 3 keeps a room without a record from reading the map under its own key, so the worst
  case is two surfaces that compare as the same selection.
