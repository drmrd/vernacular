---
slug: decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair
title: 'ADR-0190: A document that fails the strict check does not open, and repairs come in two classes'
type: decision
tags: [format, validation, migrations, repair, data-loss, storage]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0051-format-preservation-and-load-validation,
    decisions/ADR-0029-schema-registry-migration-framework,
    decisions/ADR-0182-migration-backups-in-their-own-directory,
    decisions/ADR-0183-own-id-for-a-project-started-after-a-failed-load,
    decisions/ADR-0184-known-keys-from-the-schema-for-the-save-time-graft,
    decisions/ADR-0187-projects-page-with-document-identity,
    decisions/ADR-0191-export-on-every-card-and-unchecked-copy,
    decisions/ADR-0214-a-save-keeps-a-newer-stored-file-and-writes-beside-it,
    decisions/ADR-0296-a-cladding-is-a-finish-on-the-outdoor-faces-of-a-wall-with-one-default-for-each-story,
    decisions/ADR-0298-a-rooms-own-floor-and-ceiling-finish-is-a-paint-entry-keyed-by-its-room-record,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    core/format/codec/decode-document.ts,
    core/format/codec/own-ids.ts,
    core/format/codec/own-floor-ids.ts,
    core/format/codec/own-finish-region-ids.ts,
    core/format/codec/room-records-on-each-floor.ts,
    core/format/codec/finish-regions-on-each-floor.ts,
    core/format/codec/floor-ids-in-use.ts,
    core/format/codec/painted-ids.ts,
    storage/documents/open-decoded.ts,
    app/app.tsx,
    core/migrations/migrate.ts,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/repairs/repair-list.ts,
    session/flows/open-failed.ts,
    session/handle/read-for-open.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0190: A document that fails the strict check does not open, and repairs come in two classes

## Status

Current. The owner took decisions 13, 14, and 15 of section 4.1 of
`docs/specs/2026-11-15-session-layer-and-document-identity.md` on 2026-11-15. On the same day the
owner confirmed two calls below, each in place of a stated alternative: a failed check never blocks
a save, and the general repair is an offer in the dialog. The owner approved the rest the same
day, with that specification. It supersedes the part of ADR-0051 that lets a document open after a
failed check, and it amends ADR-0178, ADR-0182, and ADR-0183. The code is in place (#685, #631).
Strict validation runs in every build. A document that fails it does not open on any read path,
and the failed-open dialog and the two repairs ship with that refusal.

## Context

Load validation runs only in development builds, against the schema for version 8 while the current
version is 17, and it filters every error about an unknown field (#631). ADR-0178 made strict
validation possible by counting additive changes in `schemaRevision`.

Section 8 of the format specification (`docs/specs/2026-06-10-vernacular-floor-plan-format.md`)
says validation is not a user-facing hard rejection, because migrations are the user-facing
compatibility path. The mixed paint entry of #624 passed the tolerant check: an entry under `paint`
has one `kind` and also carries fields that only another variant defines.

## Decision

- Validation is strict and runs in every build, by the reading rules of ADR-0178. The application
  refuses a file at a version above its own and has no read-only mode.
- Within one version, encode never lowers a revision. It writes the higher of the document's
  revision and the build's, and it checks a document that came in at a higher revision with the
  same tolerance on the way out. A migration to a higher version sets the revision back to 0
  (ADR-0178). The tolerant reading accepts an unknown field at any depth, inside a variant of a
  union too.
- A stored project that fails decode does not open. A decode that fails writes nothing. The
  migration backup is written after a decode that migrated and succeeded, before the document
  reaches the caller.
- A recovery snapshot that fails decode is not restored. It moves to the project's backups by the
  rule of ADR-0182, as the kind `refused-snapshot`, so no prune removes the unsaved work in it. The
  move runs when its project opens, before autosave starts, and again when a restore finds a copy
  that cannot be read. A notice then says that the copy could not be read and is kept.
- The user decides what happens next. A dialog says that the project did not open, gives the
  reason, and has details that can be expanded. It offers Close, Export, and, when a known repair
  applies, opening with the repair. The "Start a new project" control that the first stage builds
  is removed from that dialog. The Projects page has New project. The dialog shows on the Projects
  page, for a stored project that did not open, whether at the start, from a card, or from an
  address, and for a file that did not import there. A failed import shows the same dialog under
  the title "This file did not open.", without Export and without the replace choice, because the
  user still has the file. A file that fails to import from the editor still shows a notice with
  the reason.
- The refusal reaches users together with the dialog, in one pull request. A refused open writes
  no file of the project: no migration backup, no document, and no snapshot. It writes only the
  record in the project index, which says why the project did not open.
- A repair that loses no data is a step in the migration chain. It takes the next `schemaVersion`,
  runs with no question, and has a test that shows every value of the input is in the output.
- A repair that removes data is never in the chain. It is an entry in a named list in `core/`
  (`core/repairs/repair-list.ts`). It runs in memory first, writes nothing, says what it removes,
  and is always the user's choice. A document that comes from a higher revision gets no offer,
  because a newer build may define the fields that the repair would remove, and a repair is
  offered only when the repaired document passes the strict check.
- The list starts with two entries. The first is the mixed paint entry of #624, and the repair
  removes the fields of the other variant. The second is general: a field that the format does not
  define, outside `extensions`, anywhere in the document. The repair removes each such field, and
  the details box lists the paths. It covers a key that an older build wrote back after a migration
  had removed it. The alternative was a migration that removes the known leftover keys with no
  question. It was not taken, because it removes data that the user did not choose to remove. A
  fault of any other kind, such as a missing field or a value of the wrong type, has no repair in
  this stage.
- The repaired project can open as a new project, which is the first choice and leaves the stored
  project untouched. It can also replace the stored project, with the plain warning "The data that
  the repair removes is lost. You cannot undo this action." A replace reads the stored file again
  under the project's lock and writes only when the file still fails in the same way and the
  repair removes the same paths that the user saw. It keeps the stored bytes as a backup of the
  kind `pre-repair` by the rule of ADR-0182, and it writes the repaired document without the
  restore of unknown keys that a save does, so the removed data does not come back. For a folder
  project, a new project made from a repair is stored in the browser, and a replace writes into
  the folder.
- A failed check never blocks a save. The save is written, the last stored file that passed the
  check is kept as a backup, and the user is told. The alternative was to refuse the save, which
  loses the work since the last save.
- A test runs every registered command and checks that the document still passes the schema. It
  uses a second fixture with no planted unknown key, because the first-stage fixture fails the
  strict check by design.

## Consequences

- Sections 7 and 8 of the format specification change, and the sentence that rules out a hard
  rejection is replaced. Sections 3 and 6.4 stand: a refused document is not rewritten, and a
  repair is the user's own act. Section 5.5 of the design specification changes too.
- ADR-0051 gets a note that points to this record. ADR-0178 gets one that says the application
  refuses a newer version and has no read-only mode. ADR-0182 gets one about the new moment at
  which the backup is written.
- The first-stage specification changes in two places. Section 5.2 gets the new moment of the
  backup, and section 5.3 drops the "Start a new project" control. Both changes are made. The view
  for ports that did not resolve, the last place that offered the control, was removed on
  2026-11-22. A browser whose storage is not found now works in memory and says so.
- A user with a mixed paint entry meets the dialog at the first start after the upgrade. So does a
  user whose project carries a key that a migration removed and an older build wrote back.
- A fault with no known repair can only be exported until a build knows it.
- Saving an invalid document keeps the work, and the project then fails to open next time.

## References

- `docs/specs/2026-11-15-session-layer-and-document-identity.md`, sections 4.1, 5.2, 5.3, 5.7, 6,
  8, and 10.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, sections 3, 6.4, 7, and 8.
- ADR-0051, ADR-0178, ADR-0182, and ADR-0183, each of which carries a note that points here.
- Issues #685, #631, and #624.

## Update, 2026-12-06: a `tiled-image` file from a higher revision is refused, not repaired

ADR-0250 relies on this rule. A build at revision 1 that reads a revision 2 file holding a `tiled-image` finish reports faults and refuses the file. The repairs here apply only to a document that does not come from a higher revision, so the stored file, its backups, and its recovery copies stay as they are.

## Update, 2026-12-26: a repeated floor id is replaced when the document is read

Every lookup and command finds a floor by its id alone, and a file edited by hand can give two
floors one id. Such a file passes the schema, so it is not refused. After the check, the decode
keeps the id for the first floor in `floors` and gives each later one an id that nothing in the file
uses. An id that a removed floor left on a finish or a room record is passed over too, or the later
floor would show what belonged to the removed one. The new ids follow from the document, so each
read of one file gives the same ids. The file on disk keeps the fault until a save, so the notice
returns on every open until then.

What was stored under the repeated id counted for every floor that had it, so the repair decides
where each part goes:

- A room record goes to the floor that has the most of its walls, or to each such floor if several
  have as many. Another floor that has some of its walls gets the record too if it names a room
  there: in a copied story with one wall drawn again, the room keeps its name and ceiling height.
  The point of a record can lie in a room of any story, so it counts by itself only when no floor
  has a wall of the record. In that case the record goes to each floor where it names a room, or else
  to the first. The first of the chosen floors keeps the record, and the others get copies under new
  record ids.
- The finishes of the floor and the ceiling are copied to each later floor.
- A stair and a chimney stack are not copied, because the file holds one of each and a copy would add
  a second one to the house. They stay with the first floor, which is the floor that a lookup by the
  id has always found. The stack still rises through the floors above it. The plan drew a stair that
  starts on the repeated id on each of the floors, and now draws it on the first only. A stair from
  the repeated id to itself keeps both ends there, since the file does not say where it leads.

This repair loses no data, but it is not a step in the migration chain as the decision above asks of
such repairs: a file at the current version can have the fault, and a migration step would not run
on it. Refusing the file and offering a repair was not taken, because nothing has to be removed and
there is no choice for the user to make. Section 4.2 of the format specification states the rule.

## Update, 2026-12-26: story cladding and the finishes of one room also follow a repeated floor id

ADR-0296 stores the cladding of a story under the floor id (`story-exterior:<floorId>`), and
ADR-0298 stores the finishes of one room under the id of its record (`room-floor:<roomRecordId>` and
`room-ceiling:<roomRecordId>`). The repair of a repeated floor id covers both:

- The cladding is copied to each later floor, as the finishes of the floor and the ceiling are.
- The finishes of a room go where its record goes. A record that goes to one floor keeps its id, so
  its paint entries do not change. When a record goes to several floors, each copy gets the finishes
  under its new record id. Without them, the room on the later floor would show the finish of its
  story. A room that only the point of the record named, on a floor without its walls, no longer
  shows the finish of the record, as it no longer shows its name.

A finish can stay in the file after its floor or room record is gone. The new ids pass over the ids
in such entries, or a copied room could show the finish of a room that was removed. A finish whose
record is missing is not copied, because no floor shows it.

## Update, 2026-12-27: finish regions also follow a repeated floor id

ADR-0326 stores the areas of a wall or a ceiling as records in `finishRegions`. Each one names a room
record or, for the outside of a story, a floor id. The repair of a repeated floor id covers both:

- A region of a room goes where the record of the room goes. A record that goes to one floor keeps
  its id, so its regions do not change. When a record is copied, each copy gets a copy of each of its
  regions.
- A region outside a story is copied to each later floor, as the cladding is. That includes a region
  whose parts name walls of one floor only. A part draws nothing on a floor without its walls, so the
  house looks as it did, and no region is lost.

A copy has a new region id and the finish of its original. It stands right after its original in the
list, so the regions of each room and each story lie over each other in the same order as before. The
new floor, record, and region ids pass over the ids that a region, or the finish of a removed region,
still names. A region whose room record is missing is not copied, because no floor shows it.

In one case the look of the house changes for regions too. Suppose every wall of the upper floor
was drawn again under new ids, so that a room record names only walls of the ground floor. The
record goes to the ground floor. A room on the upper floor that only the point of the record named
then shows neither the finish of the record nor its areas.

## Update, 2026-12-28: a repeated finish region id is replaced when the document is read

A file edited by hand can also give two finish regions one id. Removing one of them, or the floor
of one, then took the other or its finish with it. The decode now keeps the id for the first region
and gives each repeat a free id with the same finish (ADR-0326). Like the floor repair it loses no
data and is not a step in the migration chain. It changes nothing that is drawn, and it shows no
notice. Section 4.2 of the format specification states the rule.
