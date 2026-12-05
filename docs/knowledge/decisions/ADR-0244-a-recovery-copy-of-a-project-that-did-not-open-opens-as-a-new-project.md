---
slug: decisions/ADR-0244-a-recovery-copy-of-a-project-that-did-not-open-opens-as-a-new-project
title: 'ADR-0244: A recovery copy of a project that did not open opens as a new project'
type: decision
tags: [storage, session, projects, crash-recovery, backup, data-loss]
related:
  [
    decisions/ADR-0119-write-ahead-crash-recovery,
    decisions/ADR-0182-migration-backups-in-their-own-directory,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0191-export-on-every-card-and-unchecked-copy,
    decisions/ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered,
  ]
sourceFiles:
  [
    docs/plans/2026-12-04-open-a-recovery-copy.md,
    storage/documents/recovery-copies.ts,
    storage/documents/document-store.ts,
    storage/snapshots/snapshot-store.ts,
    storage/documents/project-snapshots.ts,
    session/flows/recovery-copies.ts,
    editor/projects/recovery-copy-text.ts,
    editor/projects/recovery-copy-list.tsx,
    editor/projects/failed-open-dialog.tsx,
    editor/shell/project-controls.tsx,
    app/use-recovery-copies.ts,
    app/use-failed-open-dialog.ts,
    app/use-workspace-state.ts,
    e2e/tests/journeys/open-recovery-copy.spec.ts,
  ]
status: current
updated: 2026-12-05
---

# ADR-0244: A recovery copy of a project that did not open opens as a new project

## Status

Current. On 29 November 2026 the owner decided, on issues #1176 and #714, that the failed-open
dialog shows one list of all backups and recovery copies, newest first with times, and that only a
copy that passes the check opens, as a new project. On 4 December 2026 the owner took the
recommended answer to each open question of the plan: the name of the new project, the order and
the time text, one entry for copies with the same bytes, the export of a refused snapshot moved to
a later issue, and the age of the copy in the recovery prompt. Landed with the branch
`feat/open-a-recovery-copy`, which closes #1176 and #714. It amends ADR-0191 and ADR-0240, and
section 9 of `docs/specs/2026-11-15-session-layer-and-document-identity.md`.

## Context

A stored project whose document fails the check does not open (ADR-0190). Its backups and recovery
snapshots are kept, and the unchecked export carries them (ADR-0191), but no control opened one of
them. To reach the last sound state, a user had to export the archive and take it apart by hand. The backups also gained kinds that no screen named, such as
`earlier-recovered-copy` from ADR-0240.

## Decision

### What the list holds

The failed-open dialog shows one list of the copies of a stored project whose document did not
decode, for any cause of the decode, a newer version included. The list holds every file in
`.house-backups/` and every file in `.house-autosave/`: rolling snapshots, the session-start
snapshot, recovered copies, a legacy `pre-migration-v<N>.json`, and any other file, which is
listed as another kept file. An empty file is what a stopped write leaves (ADR-0240), so it is not
a copy and is not listed. The second plan file is not a recovery copy either; the two-plan-files
dialog covers it.

The list does not show for a file that did not import, nor when the storage did not answer or the
folder is not available.

### Order and time

The list is sorted newest first. A rolling snapshot or a recovered copy takes its time from the
timestamp in its name. Every other file takes the time of its last change, which for a backup is
the time it was kept. Snapshots and backups share one list sorted by that one time. Each line
reads "<label>, from <time>", where the label names the kind of copy. A copy with no known time
sorts last and reads "from an unknown time".

Copies with the same bytes show once, with the newest time. On equal times the autosave copy is
the one listed.

### The check

The check is the codec's decode, with migration, in memory: a copy at an older version that
migrates passes. Only a copy that passes has the control "Open as a new project". A copy that
fails is listed with "This copy does not open." and has no control and no repair offer. A copy
whose read rejects is listed the same way, and the rest of the list still shows.

### The open

A chosen copy opens as a new project in this browser, under a new id, with the name "<name of the
copy> (recovery copy)". For a folder project, the folder's assets are copied into the pool, as for
a repaired copy. The open runs at once on the click, with no second dialog, because it removes
nothing.

Neither the listing nor the open writes a file of the failed project: no migration backup for a
copy that migrates, no move, and no prune. Its document, its snapshots, and its backups keep their
bytes, and every copy stays after the open.

The open reads the copy again and compares its digest with the one the list read. It accepts only
a direct child of the two sidecar directories, so no read leaves them. A copy that changed, is
gone, or no longer opens writes nothing and keeps the project that is open. The page then warns
"The copy changed after the list was read. The list is read again." and reads the list again.

Neither the listing nor the open takes a project lock, as the unchecked export (ADR-0191) and the
open of a repaired copy take none.

### The recovery prompt says how old its copy is

The recovery prompt of a project that opens now reads "Unsaved changes from <time> were
recovered. Restore replaces the document you have open." The time is that of the copy that
Restore brings back, which `restorableCopyTime` gives: the newest recovered copy before any
rolling snapshot, as ADR-0240 orders them. When that time cannot be read, the prompt still shows,
without a time.

### What this build leaves out

The item of #714 "export a refused snapshot of a project that opens" is not in this build. The
list shows only for a project that did not open, so a refused snapshot of a project that opens is
still reached only through the backups. Issue #1270, in the `1.0` milestone, holds that work.

## Consequences

- A user whose project does not open gets the last sound state back from the Projects page. The
  failed project stays as it was, for a later build or for a report.
- ADR-0191 noted that a later control would need no new export, because the unchecked copy
  already carries the copies. That holds: the same copies now also open from the dialog.
- The label for `earlier-recovered-copy` that ADR-0240 asked for exists, as does a label for each
  other kind of backup.
- Each copy is read, hashed, and decoded when the list is read. Backups are never pruned
  (ADR-0182), so an old project can hold many. Only the verdicts are kept, and the list shows a
  reading state meanwhile. If the dialog proves slow, a later change can decode on demand.
- Without the Web Locks API, a second tab can prune a rolling snapshot between the list and the
  click. The digest check turns that into a refusal and a fresh list, never an open of other bytes.
- A zip store may report no time for a file, and a folder that the user copied can carry reset
  file times. Such backups sort last or out of order. Rolling snapshots keep their order, because
  their times come from their names.
- The new project's first save can fail on a full store. The save status shows it, as for a
  repaired copy, and no file of the failed project is at risk.

## References

- `docs/specs/2026-11-15-session-layer-and-document-identity.md`, sections 5.4 (point 8), 5.7, 9,
  and 10.
- Implementation plan: `docs/plans/2026-12-04-open-a-recovery-copy.md`.
- ADR-0182, ADR-0190, ADR-0191, and ADR-0240.
- Issues #1176, #714, and #1270.
