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
    docs/plans/2026-12-24-save-when-storage-is-nearly-full.md,
    docs/specs/2026-11-15-session-layer-and-document-identity.md,
    session/autosave/autosave-write.ts,
    session/autosave/create-autosave.ts,
    session/flows/restore-snapshot.ts,
    session/handle/document-handle.ts,
    session/handle/handle-internals.ts,
    session/handle/handle-save-path.ts,
    session/handle/handle-types.ts,
    storage/snapshots/snapshot-store.ts,
    storage/documents/project-snapshots.ts,
    storage/documents/document-store.ts,
    storage/documents/document-backups.ts,
    storage/fs/file-system-directory.ts,
    storage/indexeddb/indexeddb-directory.ts,
    app/app.tsx,
    app/use-recovery-copy-notice.ts,
    editor/projects/recovery-copy-text.ts,
  ]
status: current
updated: 2026-12-29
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

Changed on 2026-12-29 with the plan `docs/plans/2026-12-24-save-when-storage-is-nearly-full.md`. The
review of the branch found three cases in which a project still did not save, or in which newer
work could be lost. Point 2 has a new rule, and points 7 and 8 are new. The code follows in the
cycles of that plan.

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

2. **A save that worked removes the snapshots, also when it wrote none itself.** The first rule
   here was that a write whose snapshot failed removed no snapshot, so that an older copy stayed
   while no new one could be made. That copy protects nothing. It is older than the project that
   was just stored, and no store writes the plan file in place, so a later save cannot damage the
   stored project. It did harm in two ways. The next start offered it as unsaved changes, and a
   Restore then replaced the newer project. It also held the room that the next snapshot needed. So
   the removal after a save no longer depends on the snapshot of that write. The app knows that the
   copy is older from the order of its own steps, not from a clock. A save that fails keeps every
   snapshot, as before.

   The user's answer still removes the recovered copy. A Restore whose save worked leaves nothing
   to recover: its save removes the rolling snapshots, as every save that worked does, and the
   answer removes the recovered copy. A handle that could not set the crash copy aside writes and
   removes no snapshot, and its Restore removes only the recovered copy, as ADR-0240 says.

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

7. **A save that fails for lack of room takes room from the spare recovery files and runs once
   more.** The app knows lack of room by the name of the error, `QuotaExceededError`. It then
   removes the spare files under `.house-autosave/` and runs the save a second time. There is no
   third try. When the second save works, the first failure is neither shown nor logged.

   Which files are spare depends on the handle. A handle that manages its snapshots removes
   `session-start.json` and every rolling snapshot except two. One is the snapshot with the highest
   time in its name, which is the one that the next start offers. The other is the last snapshot
   that this open project wrote, which holds its newest work. The two are the same file unless the
   clock was set back or a snapshot came from elsewhere, for example through a synced folder. A
   handle that leaves its snapshots removes only `session-start.json`. It leaves them because one
   of the rolling snapshots is a copy that must outlive its saves: a crash copy that could not be
   set aside, or a copy that does not decode and could not be moved to the backups.

   The files that go protect nothing that a Restore can bring back, with one exception. No Restore
   and no start reads `session-start.json`. It is only listed, with the other kept copies, for a
   project that did not open. Of the rolling snapshots, a start offers the one with the highest
   time in its name. The exception is a newest snapshot that cannot be read: the open moves it to
   the backups, and the next older one is offered. Removing the older ones gives that fallback up.
   A save that works removes them as well (point 2), so the fallback never lasted beyond the next
   save. Every recovered copy and every backup stays.

   When the second save works, the write goes on as after any other save: point 2 removes the
   snapshots, and point 4 applies when the write made no snapshot of its own. When it fails too,
   the user sees the failed save, and the kept snapshots are still there.

   A failure with any other name removes nothing. A removal that fails goes to the console, and
   the save still runs again.

   This also frees a project that version 0.5.1 left stuck. There, a `session-start.json` from a
   write that failed held the room of the plan file. The first save after the upgrade removes it
   and stores the project, with no step by the user. It is also the reason why a handle that
   leaves its snapshots takes part. When 0.5.1 left a rolling snapshot beside `session-start.json`,
   the open after the upgrade finds no room to set that snapshot aside, so the handle leaves its
   snapshots. Without this rule each of its saves would fail, and neither answer to the recovery
   prompt would free any room.

   The newest rolling snapshot is never removed to make room. It can be the only copy of the
   newest work, and for a project whose first save was interrupted it is the only copy of the
   project
   ([[ADR-0318-stored-projects-stay-reachable-when-a-store-or-a-write-fails]], decision 10). The app
   would have to remove it before it knows that the save then fits.

8. **A Restore keeps the stored project first.** Before the restored document replaces the stored
   plan file, the app copies that plan file, byte for byte, to the project's backups as
   `replaced-by-restore-v<version>-<digest>.json`
   ([[ADR-0182-migration-backups-in-their-own-directory]]). The copy is the last step of the open
   project before it ends. The open project writes what is unsaved, the plan file is copied, and
   the open project ends and hands its lock over with no wait in between. If an edit arrives while
   the copy is written, the open project writes that edit and copies the plan file again. Then the
   restored document is saved. So the copy holds the bytes that the Restore replaces. When the plan
   file was written by a newer build, the file that is copied is this build's own second plan
   file, because that is the file its saves replace.

   When the copy cannot be written, the Restore stops there and the open project stays open. It
   keeps its lock and goes on saving. The stored project and the recovered copy stay as they were,
   the prompt stays, and the user reads: "Restore failed: The saved project could not be copied to
   its backups first, so nothing was replaced. The storage may be full." The error of the store
   goes to the console. A project with no plan file, or with an empty one, has nothing to keep, so
   its Restore runs as before.

   The app compares no times and does not ask who wrote the plan file. The copy is made for every
   Restore, so it is also there when the clock was set back, and when another program or a synced
   folder wrote a newer plan file after the snapshot. The list of copies of a project that did not
   open names the copy "The project that a restored copy replaced". Like every backup, it is never
   removed by the app.

   The recovery prompt keeps its text. A copy that the start offers can still be real unsaved work,
   and the app cannot tell the two apart in every case.

Why the order of points 7 and 8 is safe, store by store:

| Store                                         | Removal of spare recovery files, then the second save (point 7)                                                                                                                                                                                             | Copy of the plan file before a Restore (point 8)                                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Browser storage, origin private file system   | Each removal takes one whole file under `.house-autosave/` and no other file. The second save replaces the plan file as the first would have: the old file stays whole until `close`.                                                                       | The copy is a new file. A write that stops halfway leaves it empty or gone, and an empty file is no backup. The plan file is only read. |
| Browser storage, IndexedDB                    | Each removal is one delete in one transaction. The second save is one `put` in one transaction, and the old record stays if it is dropped.                                                                                                                  | One `put` in one transaction. It is whole or absent.                                                                                    |
| A folder on disk                              | The same as for the origin private file system. The app removes only files under `.house-autosave/` that carry the names of its own snapshot store, as a save that worked does. A file with another name stays, and so does every file outside that folder. | The same as for the origin private file system. The copy holds the bytes that are in the plan file at that moment, whoever wrote them.  |
| A `.building` archive                         | There is no snapshot and no save in place, so nothing is removed and nothing is tried again.                                                                                                                                                                | No recovery copy exists, so no Restore is offered.                                                                                      |
| In memory, when the browser keeps no projects | The same steps run on bytes that do not outlive the tab.                                                                                                                                                                                                    | The same steps run on bytes that do not outlive the tab.                                                                                |

In every store the last good copy of the project is the stored plan file, or the newest rolling
snapshot when there is no plan file yet. Point 7 removes neither, and it removes nothing at all
unless the store itself said that it lacks room. Point 8 replaces the plan file only after its copy
is whole, and a copy that fails leaves every file as it was.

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
- A start no longer offers a copy that the app knows to be older than the stored project. A copy
  can still be older without the app knowing it: a removal that failed after a save, or a plan
  file that a synced folder brought in. A Restore of such a copy keeps the newer project in the
  backups.
- After a Restore whose save worked, the next start does not offer the same crash copy again, also
  when no snapshot could be written. The exception is the one that ADR-0240 accepts: a crash copy
  that could not be set aside is offered once more.
- A snapshot that does fit can take the room that the save needs. With room for two to three plan
  files, each write stores `session-start.json` and the snapshot, fails the save once, removes
  `session-start.json`, and saves at the second try. The user sees a saved project.
- One narrow case stays stuck. When the plan file still does not fit after the removal, the save
  fails, and the kept snapshots keep their room. This needs a plan file that grew since the
  snapshot, or room that something else took in between. The user sees "Save failed" with the
  error of the store, and the changes are in the snapshot.
- A `session-start.json` that 0.5.1 left behind can hold edits of that session that never reached
  the plan file. No start ever offered it for a project that opens, and the first save that lacks
  room removes it. The project cannot save again while that file holds the room, and the app never
  had a way to bring those edits back for a project that opens.
- When a save lacks room, the older rolling snapshots go. If the newest one then turns out to be
  unreadable at the next start, no older one is left to offer.
- A Restore needs room for one more copy of the plan file. In a store that is nearly full it is
  refused until the user frees room or deletes the recovered copy.
- Each Restore adds one backup, and backups are never removed. In a folder on disk the user finds
  the file under `.house-backups/`. In browser storage the user reaches it only through the dialog
  of a project that did not open, until the app has a control that restores a file from a project's
  backups (#1186).
- A program that writes the plan file in the moment between the copy and the save of the restored
  document is not seen, and its bytes are replaced without a copy. No store lets the app copy and
  replace in one step.
- A browser that ends the tab can still leave part of a snapshot write behind. The next successful
  write removes it.

## Alternatives considered

- **Keep the rule.** The snapshot exists so that work is not lost, and the rule lost work to protect
  it.
- **Let only an explicit Save go on.** Most work is stored by the timer, and a user who sees "Save
  failed" cannot know that pressing Save would do something else.
- **Keep the older snapshots when a save worked without one of its own.** This was the first rule
  of point 2. The copy it keeps is older than the stored project, is offered as unsaved changes,
  and holds room.
- **Remove snapshots before the save, to make room.** If the save then fails for another reason,
  the newest work on disk is gone. Point 7 removes files only after a save has failed for lack of
  room, and never the newest snapshot.
- **Take back the snapshot of the same write when the save lacks room.** It frees the most room.
  But it removes the only copy on disk of the newest work before the app knows that the save then
  fits, and for a project with no plan file it removes the only copy of the project.
- **Keep only the rolling snapshot with the highest time in its name when a save lacks room.**
  After the clock was set back, the snapshot that the open project wrote last has a lower time than
  an older one, and it would go although it holds the newest work on disk.
- **Let a handle that leaves its snapshots remove nothing.** A project that 0.5.1 left with a
  rolling snapshot beside `session-start.json` opens as such a handle and would stay stuck.
- **Ask the browser how much room is free before the snapshot.** The number is an estimate for the
  whole site, and a folder on disk gives none.
- **Copy the plan file before the open project ends, and look again after the hand-over.** An edit
  can arrive between the copy and the end. A second copy after the hand-over can fail when the
  open project has already ended, and the user is then left with a closed project and an error.
  With the copy as the last step of the open project, a copy that fails always leaves it open.
- **Compare the time of the snapshot with the time of the plan file, and offer only a newer one.**
  A clock that was set back, or a plan file that a synced folder wrote, makes either time wrong.
  Hiding a copy by a wrong time loses real unsaved work.
- **Open the recovered copy as a new project instead of replacing the stored one.** Nothing would
  be replaced, but every Restore after an ordinary crash would leave two projects to tell apart.
- **A toast, or a new kind of one-time notice.** Notices of an open project are given once and
  cannot be taken back, and this one has to go away when recovery works again.
