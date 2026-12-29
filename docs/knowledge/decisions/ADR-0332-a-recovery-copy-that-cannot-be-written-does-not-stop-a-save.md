---
slug: decisions/ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save
title: 'ADR-0332: A recovery copy that cannot be written does not stop a save'
type: decision
tags: [storage, session, crash-recovery, autosave, snapshot, data-loss, notifications]
related:
  [
    decisions/ADR-0119-write-ahead-crash-recovery,
    decisions/ADR-0182-migration-backups-in-their-own-directory,
    decisions/ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered,
    decisions/ADR-0318-stored-projects-stay-reachable-when-a-store-or-a-write-fails,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-save-without-a-recovery-copy.md,
    docs/specs/2026-11-15-session-layer-and-document-identity.md,
    session/autosave/autosave-write.ts,
    session/autosave/create-autosave.ts,
    session/flows/restore-snapshot.ts,
    session/handle/document-handle.ts,
    session/handle/handle-types.ts,
    storage/snapshots/snapshot-store.ts,
    storage/documents/document-store.ts,
    storage/fs/file-system-directory.ts,
    storage/indexeddb/indexeddb-directory.ts,
    app/app.tsx,
    app/use-recovery-copy-notice.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0332: A recovery copy that cannot be written does not stop a save

## Status

Accepted with the plan `docs/plans/2026-12-24-save-without-a-recovery-copy.md`. It amends
[[ADR-0119-write-ahead-crash-recovery]] in one point: the save no longer depends on the snapshot
before it. It extends
[[ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered]] in one point: a
Restore removes the same files as "Delete recovered copy". It also explains the changes to points 8
and 10 of section 5.4 in `docs/specs/2026-11-15-session-layer-and-document-identity.md`. The choices
below were made without an owner decision and are open to change.

## Context

Each write of an open project has three steps: a recovery snapshot, the save, and the removal of
the snapshots. When the snapshot could not be written, the write ended there. Save, the timer, the
write when the page is hidden, a close, and a switch all go through that one function, so none of
them stored the project, even when the store would have accepted it (#895).

Nearly full storage is the likely way to get there. One write puts the project on disk up to three
times: `session-start.json`, the rolling snapshot, and the copy that the browser makes before it
replaces the plan file. With room for one of those and not for two, `session-start.json` fits, the
rolling snapshot does not, and `session-start.json` stays. It then holds the room that the plan
file needs. So running the save anyway is not enough.

The question is what a save risks when no snapshot was written before it. The answer depends on
how a store replaces a file:

| Store                                         | How it replaces the plan file                                                                                                | A write that stops halfway                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Browser storage, origin private file system   | `createWritable` writes to a separate file, and `close` puts it in place                                                     | The old file stays whole. A file that did not exist before is left empty or gone. |
| Browser storage, IndexedDB                    | One `put` in one read-write transaction                                                                                      | The transaction is dropped and the old record stays.                              |
| A folder on disk                              | `createWritable` and `close`, as above                                                                                       | The same as for the origin private file system.                                   |
| A `.building` archive                         | The app reads it into memory and never writes to the user's file. An export makes a new archive and hands it to the browser. | There is no snapshot and no save in place.                                        |
| In memory, when the browser keeps no projects | The bytes are replaced in one step                                                                                           | Nothing outlives the tab in any case.                                             |

No store writes the plan file in place, so a save without a snapshot cannot damage the last stored
version of a project. What the snapshot protects is the newest edit, if the tab ends during the
save or the save fails. A blocked save protects that edit even less.

## Decision

1. **The save runs after a snapshot write that failed.** This holds for every write of the handle.
   If the save succeeds, the project counts as saved: the status, the project record, a close, and
   a switch behave as after any other save. The error of the snapshot goes to the console.

2. **That write removes no snapshot.** A snapshot that an earlier write left stays until a later
   write has stored both its own snapshot and the project.

   The user's answer still removes one: a Restore whose save worked removes the answered copy and
   the snapshots that are not newer than it. An open copies the crash snapshot aside and leaves the
   original where it is. A write that prunes removes that original, but a write without a snapshot
   does not. The next start would then offer the answered copy again, and a second Restore would
   replace newer work.
   The restored project is stored by then, so nothing is lost. A handle that could not set the crash
   copy aside still removes only the recovered copy, as ADR-0240 says.

3. **A snapshot write that failed leaves none of its own files.** If it had just made
   `session-start.json`, it removes that file again, which gives the room back to the save. A
   `session-start.json` from an earlier write is an older copy and stays. The caller always gets
   the error of the write, also when the removal fails.

4. **The app says that the recovery copy is missing.** The open project has a flag for it. The flag
   is set when a save succeeds whose snapshot failed, and cleared as soon as a snapshot is written.
   While it is set, a warning banner says: "The open project was saved, but its recovery copy could
   not be written. If the browser closes during a save or after a failed one, the changes in that
   save are lost. The storage may be full. Export the project to keep a copy elsewhere."

   It is a banner because a warning toast fades after four seconds and can be pushed out by newer
   ones. It appears once for each run of failures, not at each save. Once dismissed, it stays away
   until a snapshot has worked and a later one fails. It also goes when the project closes. The
   banner lives above the editor, like the notice of a failed save, so it stays right while the
   Projects page shows.

5. **When both fail, the user sees the failed save, as before.** The flag is left as it was, since
   the last successful save is still the one the banner talks about.

6. **The save's own safety copies still stop it.** Before a save replaces a stored file that it
   cannot read, or replaces a sound file with a document that has faults, it copies the old bytes to
   the backups ([[ADR-0182-migration-backups-in-their-own-directory]]). Those bytes exist nowhere
   else, so when that copy fails, the save fails and the stored file is untouched. The same goes for
   an image that a folder still lacks.

The other steps around a save already let it pass. A failed removal of snapshots goes to the
console, as does a failure to list or remove old ones once the new one is written. A failure to list
them before that counts as a failed snapshot and falls under point 1. The preview on a project card
is part of the project record, which is written after the save and only warns when it fails. No save
writes a thumbnail file.

## Consequences

- A project that fits is stored, even when there is no room for a second copy of it.
- If the tab ends during a save that has no snapshot, the edits since the last save are gone. For a
  project that was never stored, that is the whole project. Under the old rule the same edits lived
  only in the tab.
- A snapshot kept under point 2 can be older than the stored project. One way there is a save that
  fails after its snapshot was written, followed by a save that works after its snapshot failed. If
  the project is then closed, the next start offers the older copy with its time. Restoring it
  replaces the newer project. ADR-0119 has the same limit for a removal that fails at each write.
- After a Restore whose save worked, the next start does not offer the same crash copy again, also
  when no snapshot could be written. The exception is the one that ADR-0240 accepts: a crash copy
  that could not be set aside is offered once more.
- A snapshot that does fit can take the room that the save needs. The save then fails, and the
  changes up to that moment are in the snapshot. Later saves keep failing until the user frees some
  storage, because point 2 keeps the snapshot. This was so before.
- A browser that ends the tab can still leave part of a snapshot write behind. The next successful
  write removes it.

## Alternatives considered

- **Keep the rule.** The snapshot exists so that work is not lost, and the rule lost work to protect
  it.
- **Let only an explicit Save go on.** Most work is stored by the timer, and a user who sees "Save
  failed" cannot know that pressing Save would do something else.
- **Remove old snapshots when the save has worked, whatever happened to the new one.** The older
  copy would never be offered. It would also remove the only other copy in the one situation where
  the app has just failed to make a new one.
- **Remove old snapshots before the save, to make room.** If the save then fails too, the newest
  work on disk is gone.
- **A toast, or a new kind of one-time notice.** Notices of an open project are given once and
  cannot be taken back, and this one has to go away when recovery works again.
