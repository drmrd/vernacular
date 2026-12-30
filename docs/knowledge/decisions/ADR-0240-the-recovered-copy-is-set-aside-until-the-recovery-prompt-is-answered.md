---
slug: decisions/ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered
title: 'ADR-0240: The recovered copy is set aside until the user answers the recovery prompt'
type: decision
tags: [storage, session, autosave, crash-recovery]
related:
  [
    decisions/ADR-0119-write-ahead-crash-recovery,
    decisions/ADR-0182-migration-backups-in-their-own-directory,
    decisions/ADR-0189-one-writer-and-second-tab-sees-projects-page,
    decisions/ADR-0212-one-owner-holds-the-open-project,
    decisions/ADR-0244-a-recovery-copy-of-a-project-that-did-not-open-opens-as-a-new-project,
    decisions/ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save,
  ]
sourceFiles:
  [
    storage/snapshots/snapshot-store.ts,
    storage/snapshots/recovered-copy.ts,
    storage/documents/project-snapshots.ts,
    storage/documents/document-backups.ts,
    session/handle/open-document-handle.ts,
    session/handle/document-handle.ts,
    session/handle/set-aside-recovered-copy.ts,
    session/flows/restore-snapshot.ts,
    session/flows/start.ts,
    storage/project-files/workspace-files.ts,
    app/use-workspace-state.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0240: The recovered copy is set aside until the user answers the recovery prompt

## Status

Current. The owner decided on 19 November 2026 that the crash copy stays aside until the user
answers the recovery prompt, and later chose to move an older recovered copy to the backups when
a second crash comes before an answer. On 29 November 2026 the owner also decided that a discard
on a handle that leaves its snapshots keeps every rolling snapshot. Landed with the branch
`fix/keep-crash-copy-until-answered`.

Updated on 2026-12-04. The start now also weighs never-saved projects when the index has records.
See the bullet on how the start picks among never-saved projects, and issue #1245.

Decided on 2026-12-24. A project whose first save was interrupted has an empty plan file. When it
also holds a copy that restores, the start treats it as never saved. See
[[ADR-0318-stored-projects-stay-reachable-when-a-store-or-a-write-fails]].

Extended on 2026-12-28 by [[ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save]].
A save can now work without a snapshot. Once the restored document is stored, Restore removes the
same files as "Delete recovered copy".

Extended again by that record on 2026-12-29. Before a Restore stores the restored document, it
copies the stored plan file to the project's backups as `replaced-by-restore`. A Restore that lacks
room for that copy, or for the save after it, replaces nothing. It removes only what it wrote
itself: its copies, and the file that held the room of the save. The save of a Restore removes every
rolling snapshot, as any save that worked does, also when it could write no snapshot of its own. A
handle that leaves its snapshots still removes only the recovered copy. A save that lacks room can
remove rolling snapshots, but never a recovered copy. It removes the newest snapshot only when the
recovered copy that was set aside from it still holds the same bytes. From a handle that leaves its
snapshots, such a save removes only `session-start.json`.

## Context

A crash leaves its unsaved work in the newest rolling snapshot of the project, and the next open
offers it through the recovery prompt. Every save that succeeds prunes the rolling snapshots, and
editing and autosave go on while the prompt waits. A save before the answer therefore removed the
crash copy, and Restore then found nothing. ADR-0119 recorded this as a known limit.

## Decision

The crash copy is kept in a file of its own until the user answers.

- The open first moves each recovery copy that does not decode to the backups. When that move
  did not fail, and the open was not asked to leave its snapshots, the open copies the newest
  rolling snapshot, byte for byte, to `.house-autosave/recovered-<ms>.json`, where `<ms>` is the
  timestamp of that snapshot. When a non-empty recovered copy with that timestamp is already there,
  nothing is written, so a reload or a second open sets nothing new aside.
- Prune and the rolling cap remove only `session-start.json` and `snapshot-*.json`, so no write or
  prune of the handle covers or removes the recovered copy.
- Restore reads the newest non-empty recovered copy first, even when a rolling snapshot is newer,
  and falls back to the newest rolling snapshot. `isRecoverable()` is true when either exists.
- The start picks among the never-saved projects that hold a copy that restores: a timestamped
  rolling snapshot or a non-empty recovered copy whose bytes decode. A project whose copies are
  all empty or do not decode is passed over, and its files stay. A copy that cannot be read gives
  no verdict, so that project stays in the choice. A snapshot name with no timestamp no longer
  counts as time zero, so a project with only such snapshots is left out. Of those that remain,
  the start takes the newest by snapshot time. When the index has records, it opens that project
  instead of the latest record if the record's `lastUsedAt` is absent, cannot be parsed, or is not later than the project's newest snapshot
  time. A tie goes to the never-saved project. On 3 December 2026 the owner chose this rule,
  newest activity wins, over always opening unsaved work first. A recovered copy that cannot be
  read counts as absent, and the start places that project by its newest rolling snapshot. When
  the project has no rolling snapshot, the start leaves it out and logs a warning that names it.
  Restore does not fall back this way. When it cannot read the recovered copy, it shows the
  storage-unavailable notice and deletes nothing. A fallback to the rolling snapshot would delete
  a copy that nobody read, because of the removal described in the next item. The owner chose the
  notice on 3 December 2026.
- Restore removes the recovered copy once the restored document is stored. A save that fails keeps
  it, and a removal that fails goes to the console and leaves the restored handle in place.
  "Delete recovered copy" removes the copy, then `session-start.json` and the rolling snapshots
  that are not newer than the copy. A newer rolling snapshot stays for the next save or the next
  start. When the removal rejects, no snapshot is removed, the prompt stays, and the error is
  logged.
- An open whose set-aside fails, for example on a full store, still opens. It logs the fault once,
  and its handle leaves the rolling snapshots alone for that session, so the crash copy stays the
  newest snapshot. A Restore from that handle gives a handle that leaves them alone as well. The
  same holds after a refused copy could not be moved. "Delete recovered copy" from such a handle
  removes the recovered copies as usual and keeps every rolling snapshot, so the crash copy that
  could not be set aside is offered at the next start. A write that fails takes its partial file
  with it when it can.
- A second crash before an answer leaves a newer rolling snapshot. The next set-aside writes it as
  the new recovered copy and then moves every other non-empty recovered copy to the backups under
  the kind `earlier-recovered-copy`. A copy with a higher timestamp counts as earlier too, because
  the rolling snapshot was written after it. Each earlier copy is removed only after its backup is
  written, so a fault leaves the bytes in two places and never in none. A move that fails rejects
  and is tried again at the next set-aside, when the newer copy is already there, and again at the
  answer, which moves every other copy before it removes the newest one. An earlier recovered copy is never
  deleted unless its bytes are in the backups.

Two other designs were set aside. Holding every save until the answer leaves edits unsaved in the
meantime. Reporting an empty Restore still loses the copy. Keeping the copy in `.house-backups`
under a new kind was also set aside, because backups are never removed and the answer must
remove this copy.

## Consequences

- The copy survives a save, a reload, or a close before the answer, and the next start offers it
  again.
- With the Web Locks API, a second tab cannot open the project and leaves the autosave folder as
  it was. Without that API, both tabs see one recovered copy. An answer in one tab can remove a
  copy that the other tab set aside, so the other tab's Restore can then find nothing. This is the
  limit of spec section 5.4, point 6, and it stays.
- A recovered copy that no longer decodes, such as one from a newer build, moves to the backups as
  a `refused-snapshot` like any refused recovery copy.
- An empty `recovered-*.json`, which a stopped write leaves behind, does not count as a copy.
  Reads, the answer, and the move of older copies pass over it, and none of them removes it. The
  move of refused copies at a later open treats it like any file that does not decode.
- Builds from version 0.3.4 on prune only their own snapshot files and match only `snapshot-*`
  names for recovery, so after a downgrade to one of them the recovered copy is ignored and kept,
  and a later upgrade offers it again. An older build prunes every file in `.house-autosave/` and
  removes the copy.
- After a failed set-aside with no earlier recovered copy, the restored crash copy stays a rolling
  snapshot, so the next start offers it once more. The same session does not offer it again. This
  is the same trade as for a removal that fails.
- If the clock is set back between two crashes while snapshots of the first are still rolling, the
  open can take the older snapshot for the newest. The rolling cap has always had this limit, and
  it stays.
- The backups list needs a label for `earlier-recovered-copy` (#1176). Done: the list of recovery
  copies in the failed-open dialog has a label for every kind of backup, this one included, and
  it counts `recovered-*.json` (#714, ADR-0244).
  The start without a document (#994) is done. With an empty project index, the start opens the
  project that holds only a recovery snapshot. A browser that already has an index record still
  opens the latest record unless a never-saved project has newer activity (#1245), and #994 is
  closed by the pull request that adds this.
