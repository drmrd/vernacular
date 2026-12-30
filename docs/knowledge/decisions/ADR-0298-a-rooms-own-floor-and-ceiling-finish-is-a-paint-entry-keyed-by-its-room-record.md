---
slug: decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record
title: "ADR-0298: A room's own floor and ceiling finish is a paint entry keyed by its room record"
type: decision
tags: [core, paint, surface-ref, surface-treatment, rooms, room-identity, commands, format, schema]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0250-tiled-image-finishes-and-world-anchored-texture-coordinates,
    decisions/ADR-0308-a-selected-room-is-finished-alone-or-with-every-room-of-its-story,
    decisions/ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    docs/specs/2026-06-29-finishes-system.md,
    docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md,
    core/model/paint.ts,
    core/model/types.ts,
    core/model/factories.ts,
    core/paint/room-finish.ts,
    core/paint/resolve-surface-paint.ts,
    core/commands/handlers/paint-commands.ts,
    core/commands/handlers/room-commands.ts,
    core/commands/handlers/room-finish-record.ts,
    core/commands/handlers/empty-room-record.ts,
    schema/19/revision-7/vernacular.schema.json,
  ]
status: current
updated: 2026-12-29
---

# ADR-0298: A room's own floor and ceiling finish is a paint entry keyed by its room record

## Status

Current. Decided with the plan `docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md` for
issues #1560 and #1561. Amends [[ADR-0056-surface-paint-selection-and-treatments]] and
[[ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor]].

The model, the commands, and the format come first, with #1560. The 3D view, the plan, and the
inspector came after it with #1561, and ADR-0308 records how they show and edit a room finish.

## Context

A floor finish and a ceiling finish were stored once per story, so every room on a story shared
them. The inspector offers no finish controls on a story with more than one room, because an edit
there would repaint all of them. A house often has wood in one room and tile in the next. Room data
binds to its room through a room record (ADR-0203), which survives a wall that tees in, a stub, or a
redrawn wall.

## Decision

Two surface kinds name a room's floor and a room's ceiling. Their entries live in the paint map
beside every other paint entry, under `room-floor:<room record id>` and
`room-ceiling:<room record id>`. The record id is the whole rest of the key, separators included. A
room that has no entry of its own shows the entry of its story (`floor:<floor id>` or
`ceiling:<floor id>`), which stays the default for every room.

A surface reference names a room by its scene id, because a room has no stored identity before its
first record. Only keys built from a record id are written to a document.

### The life of the record

The first finish on a room creates its record in the same command. A record stays while a paint
entry names it, and removing a room's last finish removes a record that holds nothing else.

There is one exception. When two rooms have merged, the record of one holds the merged room and the
other is set aside, ready to take the room as soon as the first is gone. An empty record therefore
stays when another would take its room, so going back to the story finish never shows the finish of a
room that no longer exists.

The exception covers every command that can empty a record, the room commands included. Before this
decision a room command removed a record with its last field, and the record that was set aside took
the merged room. With finishes, that let a cleared purpose change the floor of the room. Clearing
the last field of a merged room now leaves the room without that field. The values of the other
former room come back when the wall between them is drawn again.

The empty record stays after that wall is drawn again, and it can hold the room at a later merge.
The merged room then shows the story finish, while the other room's finish stays stored and returns
with the wall.

### Wall edits

Wall commands never copy or remove a room finish. The finish goes where the record goes. A divided
room keeps it on the part that keeps the record, and the other part shows the story finish. Two
merged rooms show the finish of the record that holds the merged room, and drawing the wall again
gives both finishes back. When an outside wall is deleted, the room is gone and its finish shows
nowhere until a new wall closes the room.

### A command from an old view

The first finish changes the room's id. A second paint command that was built from the view before
that still names the old id, and it changes nothing. It would otherwise store a second record for the
same room, and a finish that no view shows.

A paint command can also name a stored record that no room holds now, such as the one set aside when
two rooms merged. It was built from a view that still showed the former room, and it changes nothing
either. The merged room would not show the new finish, and the former room would have it when the
wall is drawn again, although nobody saw it go there. The finish the record already has stays
stored. A command that removes the finish of such a record still works, because it leaves nothing
behind that no view shows.

### Format

The change is additive. `schemaRevision` goes up by one (version 19, revision 7), no stored value is
rewritten, and there is no migration step. The only difference in the schema is the description of
`paint`. A build at revision 6 keeps the room entries and shows the story finish.

## Consequences

- Asset collection, the strict check, and undo handle room entries with no code of their own,
  because the entries are in the paint map. One function, `shownSurfaceKey`, decides which entry a
  surface shows. The 3D materials and the plan's room fills ask it.
- An entry can outlive its room, when its record is unbound or its story was removed. It is kept and
  ignored, like a wall-face entry of a deleted wall, and an image it names stays in the saved file.
- A record can hold no field of its own.
- A ceiling finish has no depiction in the plan view.

## Known limits

- When two stories share wall ids, a finish for a room of either story can go to the room of the
  first story in the file. The application gives each wall an id of its own, so only a hand-made file
  can be like this. Two rooms with no record and the same wall faces then have the same id, and the
  command takes the first one it finds. If the room of the first story already has a record, the
  finish is stored under a second record and shows nowhere. A room name goes to the first story by
  the same rule.
- The room commands do not refuse a target from an old view. A name set through the id a room had
  before its first record is stored in a second record, which binds to no room.
- A build at revision 6 still removes a record with its last field, also when a finish names that
  record. The entry then has no record, and the room shows the story finish in every build.

## Alternatives considered

- Two fields on the room record. All room data would have one owner and no entry could be without a
  record, but every reader of the paint map would need a second source.
- Keys built from the room's wall ids. They change on a stub or a redraw, which is the failure
  ADR-0203 removed.
- A copy of the finish for both parts of a divided room. It needs a second record made by a wall
  command, which ADR-0203 does not do for any other field.
- A `schemaVersion` step. Nothing stored changes, so a migration would have nothing to do.

## References

- `docs/plans/2026-12-05-per-room-floor-and-ceiling-finish.md`.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1.
- Issues #1560 and #1561.

## Update, 2026-12-29: the walls of a room follow the same rules

[[ADR-0314-a-room-gives-its-walls-one-finish-and-a-gable-wall-and-the-roof-trim-are-parts-of-the-roof-finish]]
adds a third room surface, `room-walls:<room record id>`, with `story-walls:<floor id>` as its
default. What this record says about a floor and a ceiling holds for the walls as well: the first
finish creates the room record, the finish goes where the record goes, and removing the last one
removes a record that holds nothing else.

[[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]
adds one more reason for a record to stay. A record with a finish region is kept, also when its
last field and its last finish are gone.
