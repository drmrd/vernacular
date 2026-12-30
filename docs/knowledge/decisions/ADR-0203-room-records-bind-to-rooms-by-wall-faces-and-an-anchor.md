---
slug: decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor
title: 'ADR-0203: A room keeps its data in a stored room record that binds to its room by wall faces first and an anchor second'
type: decision
tags: [topology, rooms, room-identity, format, schema, migration, commands, kernel]
related:
  [
    decisions/ADR-0036-room-metadata-overrides-and-labels,
    decisions/ADR-0018-scene-graph-derivation,
    decisions/ADR-0026-room-derivation-planar-face-enumeration,
    decisions/ADR-0029-schema-registry-migration-framework,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0199-derived-tolerances-exact-junctions-and-lengths-that-read-back,
    decisions/ADR-0201-wall-path-accessor-and-the-arc-wall-made-by-bending,
    decisions/ADR-0202-overlapping-walls-share-one-edge-and-drawing-over-a-wall-merges,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name,
    decisions/ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls,
  ]
sourceFiles:
  [
    core/topology/rooms.ts,
    core/model/types.ts,
    core/model/paint.ts,
    core/commands/handlers/room-commands.ts,
    core/commands/handlers/empty-room-record.ts,
    core/commands/handlers/register-all-project-commands.ts,
    core/migrations/schema/rekey-room-overrides.ts,
    core/migrations/schema/room-records.ts,
    core/topology/room-records.ts,
    core/topology/room-records-rebind.ts,
    core/topology/room-ids.ts,
    core/commands/room-record-binding.ts,
    core/architecture-era/resolve-period.ts,
    core/architecture-era/resolve-style.ts,
    editor/shell/inspector.tsx,
    tests/format/room-records-binding.test.ts,
    docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md,
  ]
status: current
updated: 2026-12-26
---

# ADR-0203: A room keeps its data in a stored room record that binds to its room by wall faces first and an anchor second

## Status

Current. The owner approved the kernel specification
(`docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`) on 2026-11-18, including its
decision 4: a room record binds to its room by wall faces first and by a point second. This record
answers the umbrella specification's question of how room identity survives a wall split, and how
existing room overrides migrate.

It supersedes in part [[ADR-0036-room-metadata-overrides-and-labels]]: the key, the sorted ids of a
room's bounding walls, under which `Project.roomOverrides` stores a room's data. The rest of ADR-0036
stands. The note in ADR-0036, a note on the room id in ADR-0026, section 3.2 of the design
specification, and the format specification's description of `roomOverrides` change with the pull
request that brings the records.

The code arrives in the kernel stage (#687). Until then a room's data is found by the key of its
bounding walls.

Note (2026-12-14): the records landed at schema version 19, revision 0.
`Project.roomRecords` replaces `Project.roomOverrides`, and `applyRoomOverrides` and the lookup by
the wall key are gone. The format specification (section 4.1), section 3.2 of the design
specification, ADR-0036, ADR-0026, and ADR-0018 changed with it. The code differs from the text
below in these points:

- The moment of the first anchoring. The wrapper does not anchor before the handler runs. It keeps
  the floors as they were, runs the handler, and then anchors the records that have no anchor
  against those earlier walls. It does this only on the floors whose wall list the handler
  replaced, and only when the handler left `roomRecords` alone. The rebind step follows. A wall
  edit gets the same result as the rule below describes, and a command that changes no walls
  anchors nothing.
- The modules. The binding rule and the anchor are in `core/topology/room-records.ts`, the rebind
  step and the anchoring in `core/topology/room-records-rebind.ts`, the two id forms in
  `core/topology/room-ids.ts`, and the search for a point inside a room in
  `core/geometry/interior-point.ts`.
- The migration is `roomOverridesToRecordsMigration` in `core/migrations/schema/room-records.ts`.
  An override field named `id`, `floorId`, or `boundary` does not overwrite the value the
  migration computes. A key whose walls no single floor holds gets a record with no floor.
- A new record's id is a random UUID, fixed when the command is made.
- `roomKey` stays, because the room walk still builds a first id with it. The version 17 migration
  has its own copy of the room key (`localRoomKey`) and imports nothing from the kernel, so the
  copy that the migration section below names has landed. A room keeps its `wallIds`, because a
  migrated record is matched against them.
- An override field named `anchor` does not overwrite the computed value either, so a migrated
  record carries no anchor.
- A version 18 key binds by its exact wall set (decided 2026-12-14). The key of a corner closet or
  an island room is a subset of the walls of the room around it, and a key that holds a stub id is
  covered by no room's faces. Scoring such a record by faces would move its name to the larger room
  or lose it, and the first wall edit would make that permanent. The exact match is the rule version
  18 used, so it cannot put the record on a different room than version 18 did. It ends at the
  floor's first wall edit, which writes the record's sides and anchor. The rule for a record that
  has an anchor does not change, and the kernel specification (section 5.6, points 3 and 10) changed
  with it, as did the format specification (section 4.1).
- The format test is `tests/format/room-records-binding.test.ts`.

Note (2026-12-14), a wall over the anchor: the wrapper writes a record's anchor at the center of
its room, and a partition snapped to the midpoints of a room's walls stands on that point. The body
of the wall covers the anchor, so the clear outline of neither part holds it. Under the rule above
neither part is admitted at a score of one half, and the record would go unbound on a common edit.
The binding now treats the wall as part of the room for this one test:

- When no room on the floor holds the anchor in its clear outline, a room whose outer outline (the
  room plus the bodies of its bounding walls) holds it counts as holding it for the admission at a
  score of at least one half.
- Among the admitted rooms, the larger share of faces wins, then the larger room, then the earlier
  room in the kernel's list. The record's faces and anchor are then rewritten into that part, so
  later binds score one.
- The order itself and the last step (a record without a room takes the room that holds its anchor)
  keep the clear outline. A record that shares no face with a room never binds through a wall.
- Deleting the end wall of a named room still leaves its record unbound. The anchor then lies in
  open space, and no outer outline holds it.
- The format, the schema version, and the format specification do not change.

Note (2026-12-24), an empty name: a room name with no text in it is no name. No command stores one any
more. A record of an older file that holds only an empty name binds after every other record, so it
cannot take a room from a record with something in it
([[ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name]]).

Note (2026-12-26), a room that moves: the anchor moves with the walls of its room. When a command
gives at least two of a record's faces, and more than half of them, one and the same motion, the
command step gives the anchor that motion before the rebind. The rebind of that command then leaves
the stored faces of the record as they are, so a room moved across its copy in several steps does
not take the faces of the copy. The next command that does not move the anchor rewrites them as
before. The binding stays a pure function of the document. Before this, a room moved away from its
own pasted copy lost its name, or the copy took it
([[ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls]], decisions 6 and 7).

Limits:

1. A record that is already unbound and a neighbor that bears at least half of its faces: when a
   wall of that neighbor is moved onto the stale anchor, the neighbor takes the name. The earlier
   rule did the same once the wall had passed the anchor. The new rule starts one wall thickness
   sooner. This is the same accepted behavior, not a new kind.
2. When a wall stands on the anchor and no part bears half of the record's faces, the record stays
   unbound and kept.
3. The anchor can lie under the body of a stub wall, because the clear outline ignores stubs. That
   causes the second limit. It is not part of this change, and a follow-up issue tracks it.

Alternatives not taken: moving the anchor off the center (any single point can be covered by a
wall, and existing anchors would stay where they are); testing the room's centerline outline (the
point test on an edge is exact, so on a turned room both parts or neither could claim a point on
the shared centerline); repairing the binding in the command step from the rooms before and after
(the binding must be a pure function of the document, and the scene derivation binds with no
history); admitting any room with half the faces when no room holds the anchor (this undoes the
2026-11-23 condition: the neighbor of an opened room would take the name).

Amendment (2026-12-24), a record with no field: [[ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record]]
stores a room's own floor or ceiling finish as a paint entry that names the room's record, so a
record can now be needed while it holds no field. The section "Room ids and the life of a record"
says when an empty record stays. It said before that a record whose last field is cleared is
removed, and that records exist only while they hold something the user entered.

## Context

A room's id is the sorted ids of its bounding walls (`core/topology/rooms.ts`). The user's data for a
room is stored under that key in `Project.roomOverrides` and found by exact match. The key is taken
from every half-edge of the face before dead-end stubs are removed, so a short stub wall drawn inside
a room adds its id to the key. The room gets a new id, and its name, purpose, period, style, ceiling
height, and custom outline no longer match. Nothing is deleted, and nothing tells the user. Deleting
a wall and drawing it again gives a new wall id and the same result.

Paint does not have this fault: a wall face is keyed by wall id and side, and a floor or ceiling by
floor id. Once arcs exist the key has a second fault. A round room of two arc walls, divided by a
partition that crosses both arcs, gives two rooms with the same three walls and so the same id.

## Decision

### A room record

The user's data for a room is a room record, stored in the document as a list. A record holds:

- an id of its own, which never changes;
- the floor it is on;
- its boundary: the wall faces that bounded its room when the record was last bound, each a wall id
  and a side;
- its anchor: a point inside the room at that time;
- the fields the override holds today.

Rooms are still derived from the walls and never stored (ADR-0026). A record is not a room. It is user
data that looks for its room.

### The binding rule

The kernel binds records to rooms with one rule, and the binding is a pure function of the document.

1. The score of a record for a room is the share of the record's boundary faces that bound that room.
2. A pair is admitted when its score is one, or when its score is at least one half and the room
   holds the record's anchor. The owner decided the condition on the anchor for a score below one on
   2026-11-23 (see "Decided points"). When a wall stands on the anchor and no room's clear outline
   holds it, a room whose outer outline holds it counts as holding it for this admission only (see the
   2026-12-14 note on a wall over the anchor).
3. Admitted pairs are taken in order: highest score first, then the room that holds the record's
   anchor, then the larger room, then the earlier record. Each record gets at most one room and each
   room at most one record.
4. A record still without a room takes the room that holds its anchor, if that room has no record.
5. A record still left over is unbound. It is kept and listed.

Item 1 and item 2 do not apply to a record in the form the version 19 migration writes (no anchor,
and no face with a side). It is a version 18 room key, and it binds the way that key did: only to the
room whose wall ids, dead-end stubs included, are exactly the record's wall ids. Every other room
scores zero for it. Before its floor's first wall edit it sits on the room it had at version 18 and
on no other. A key that matched no room at version 18 stays unbound.

### One step after wall edits

After every command that changes a floor's wall list, one step rewrites each bound record of that
floor: its boundary becomes the room's current faces, and its anchor moves only if it is no longer
inside the room. Unbound records are not touched.

Before the handler runs, the same wrapper gives every record of that floor that has no anchor yet its
sides and its anchor, bound against the rooms of the floor as it was. There the record still matches
its room, so the edit that follows binds it with the full rule.

- The binding and the rewrite are kernel functions in `core/topology/`. The plan puts them in
  `core/topology/room-records.ts`, so that topology does not import commands.
- They read the wall network through the one memo of the plan geometry, so the step builds no second
  network, and a wall command builds the changed floor's network once.
- The wrapper is one function in `core/commands/` (the plan names
  `core/commands/room-record-binding.ts`), registered once beside the project commands. No handler
  calls it by name: the registration wraps every project command, runs the handler, and then runs the
  step for each floor whose wall list the handler replaced.
- It runs inside the command, so undo reverts it with the rest.

The command layer specification takes this step as an input and runs it after a handler's apply and
before the change set is computed. When change sets exist, the step becomes a reader of the change
set. ADR-0179 and the command layer redesign the place it is registered.

### What this gives the user

| Edit                                               | Result                                                                                                                                                                                                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A stub or a tee wall is added                      | Nothing changes. Every face of the record still bounds the room.                                                                                                                                                                                     |
| A wall is deleted and drawn again, or is split     | Nothing changes. The other faces carry the record, and the step then learns the new wall.                                                                                                                                                            |
| A wall is dragged and the room shrinks or grows    | Nothing changes. Faces do not depend on position.                                                                                                                                                                                                    |
| The whole plan is moved, turned, or mirrored       | Nothing changes, for the same reason.                                                                                                                                                                                                                |
| A partition divides the room                       | The part that keeps the larger share of the record's faces keeps the record. On a tie, the part that holds the anchor. When the partition stands on the anchor, the larger part, then the part the kernel lists first. The other part has no record. |
| A partition between two named rooms is removed     | The merged room keeps one record. The other is unbound and kept.                                                                                                                                                                                     |
| That partition is drawn again                      | Both rooms have their records again.                                                                                                                                                                                                                 |
| Every wall of a room is deleted and new ones drawn | The record is unbound while the room is gone, and its anchor finds the new room.                                                                                                                                                                     |
| An outside wall of a named room is deleted         | The room is gone and the record is unbound. No neighbor holds its anchor, so none takes it. When a new outside wall closes the room, the record returns.                                                                                             |

### Room ids and the life of a record

- A room with a record has an id made from the record's id, and a room without one has an id made
  from its faces. The plan fixes the forms `room:record:<recordId>` and `room:faces:<faces>`, where
  `<faces>` is the sorted list of `<wallId>:<side>` joined with `|`. The faces id differs from every
  record id, and it differs for the two halves of a divided round room, because faces carry a side.
- The first command that sets a field on a room, or gives it a floor or ceiling finish of its own,
  creates its record, with an id fixed when the command is made, so redo gives the same record.
- A record stays while a paint entry names it. A command that leaves a record with no field and no
  paint entry removes it, unless another record would then take the room. That happens after two
  rooms merge: the record that was set aside would put the data of a room that is gone on the merged
  room (ADR-0298).
- The room commands take the record id, or the room's current id when it has no record yet. The
  lookups in `core/architecture-era/` do the same.
- The application never deletes an unbound record. The cost is that a name can come back: a user who
  deletes a named room and later draws a new room around the same spot finds the old name on it. The
  other choice is to delete user data when walls are deleted. A list of unbound records with a
  control to delete them is later work.

### The migration

`roomOverrides` becomes a list of room records. That takes the next free `schemaVersion` when it
lands (19, if the junction migration of ADR-0199 took 18 and no other step landed between them), and
a migration that loses nothing:

- a record's id is its old key, which is unique in the map and needs no random value;
- its boundary is the wall ids of the key, with no side, because finding the side needs a derivation
  and a migration must not depend on the live kernel. Such a record binds by its exact wall set (see
  "The binding rule"). In a record that has an anchor, a face with no side matches either side. The
  first wall command on that floor writes the sides and the anchor after its handler runs, against
  the walls from before the edit;
- its floor is the floor that holds its walls;
- a key whose walls no longer exist becomes a record with no floor. It was already dead under the old
  rule, and it is kept, as the migration to version 17 kept such keys;
- every field of every override is in the output, and the test shows it.

This is the migration class of [[ADR-0190-strict-check-refuses-and-two-classes-of-repair]]: a change
that loses no data is a step in the migration chain, runs with no question, and has a test that shows
every value of the input in the output.

The existing migration to version 17 imports `roomKey` from the kernel
(`core/migrations/schema/rekey-room-overrides.ts`). It gets its own copy of that one line, so removing
`roomKey` cannot change an old migration. The format test `tests/format/room-overrides-binding.test.ts`
moves to the records in the same pull request.

## Alternatives considered

A point alone, where the record belongs to whichever room holds it. It breaks when a wall is dragged
past the point: the neighbor takes the name.

Faces alone, with no point. A room rebuilt with new walls loses its record. Faces and a point each
cover the other's gap.

A tie-break on the fewest other faces, with the faces of stub walls added to a room's faces, for
a migrated record. It fixes the known cases, but it changes the fixed order for every record, changes
the faces that name unnamed rooms, and stays a guess where the exact answer is known.

The anchor computed in the migration. It needs the rooms of the version 18 walls, which means the
live kernel inside a migration or a frozen copy of the whole room derivation. A cheap point such as
the center of the walls falls inside an island room for the room around it.

Keep today's key and repair it after each edit. Not weighed further, because the key cannot tell the
two halves of a divided round room apart.

## Consequences

- A room keeps its name, purpose, period, style, ceiling height, and custom outline through stubs,
  splits, drags, and redrawn walls. Each row of the table above is a test.
- A document at version 17 with room overrides has the same data on every room after the migration
  and one edit. When that first edit deletes and redraws every wall of a room, or deletes its
  outside wall, the result is the one in the matching row of the table above.
- The binding rule has cases no table can list. A wrong binding puts a name on the wrong room, which a
  user sees at once and cannot explain. Property tests and the rule's fixed order guard it, and since
  an unbound record is never deleted, a wrong binding loses nothing.
- During an end drag the step derives the changed floor's rooms once per pointer move, and the scene
  graph can derive the rooms part a second time after the step rewrote the records. Both run on the
  network the memo already holds. No time was measured.
- A version 18 key that was already dead stays unbound and listed. It does not come back by a face
  match.
- The room commands, the inspector, and the lookups in `core/architecture-era/` move from the wall
  key to the record id.

## Decided points

- The owner decided on 2026-11-23 the anchor condition for a score below one (kernel specification,
  section 5.6, point 3): a score of at least one half admits a pair only when the room holds the
  record's anchor. The reason he accepted: a user's room name never moves silently to a neighbor,
  and an unbound name is kept and listed, which is easier to recover than a wrong name. Without the
  condition a common edit names the wrong room. In a row of rooms under one long outside wall,
  deleting the end wall of a named room leaves its neighbor bounded by half of the record's faces,
  and an unnamed neighbor takes the name for good. He did not choose scoring by the length of
  the shared face stretches, which needs a new stored field, or keeping the rule without the
  condition.

## References

- `docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`, section 5.6.
- `docs/plans/2026-11-19-geometric-kernel-and-first-arc-wall.md`, "Decisions this plan makes".
- `docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.4 and 8.
- Issue #687.
