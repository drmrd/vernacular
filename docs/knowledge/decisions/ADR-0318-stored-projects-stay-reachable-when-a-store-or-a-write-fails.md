---
slug: decisions/ADR-0318-stored-projects-stay-reachable-when-a-store-or-a-write-fails
title: 'ADR-0318: Stored projects stay reachable when a store or a write fails'
type: decision
tags: [storage, session, projects, crash-recovery, assets, data-loss]
related:
  [
    decisions/ADR-0003-storage-provider-pattern,
    decisions/ADR-0022-storage-capability-detection,
    decisions/ADR-0028-directory-port-folder-storage-seam,
    decisions/ADR-0042-underlay-asset-persistence,
    decisions/ADR-0119-write-ahead-crash-recovery,
    decisions/ADR-0188-project-id-address-and-index-record,
    decisions/ADR-0189-one-writer-and-second-tab-sees-projects-page,
    decisions/ADR-0211-stored-indexeddb-records-become-files,
    decisions/ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-keep-user-data-safe.md,
    docs/specs/2026-11-15-session-layer-and-document-identity.md,
    app/resolve-project-store.ts,
    app/create-session-ports.ts,
    storage/project-storage.ts,
    storage/opfs/opfs-probe.ts,
    storage/opfs/file-system-use.ts,
    storage/fs/directory-port.ts,
    storage/fs/file-system-directory.ts,
    storage/directory-asset-cache.ts,
    storage/indexeddb/indexeddb-directory.ts,
    storage/project-files/workspace-files.ts,
    session/projects/reconcile-index.ts,
    session/flows/delete-project.ts,
    session/autosave/autosave-write.ts,
    tests/architecture/app-reaches-stores-through-flows.test.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0318: Stored projects stay reachable when a store or a write fails

## Status

Accepted on 24 December 2026 with the plan `docs/plans/2026-12-24-keep-user-data-safe.md`. The
code follows in the cycles of that plan. This record explains the changes to sections 5.6, 5.7,
5.8, 5.9 and 5.10 of `docs/specs/2026-11-15-session-layer-and-document-identity.md`.

This record does not say what happens when a recovery snapshot cannot be written.
[[ADR-0332-a-recovery-copy-that-cannot-be-written-does-not-stop-a-save]] does: the save runs without
it. A first save can therefore run with no snapshot behind it. If the tab ends during that save, it
leaves the empty plan file with no readable snapshot of decision 10, and the project does not open.
When a save lacks room, that record lets it remove `session-start.json` and older rolling snapshots.
It removes the newest snapshot only when a recovered copy holds the same bytes, so a readable copy
of decision 10 stays.

## Context

A search for defects found nine ways to lose work, or to lose sight of it. Most of them start with
something the browser is allowed to do: refuse a write because the disk is full, close a database
connection, reject the call for the origin private file system once, or end the tab halfway
through a write. The application treated each of these as if it could not happen.

Three facts shape the decisions:

- The file system API makes a new file with 0 bytes first and puts the content in place when the
  write closes. An interrupted write of a new file therefore leaves an empty file. An existing file
  keeps its old content.
- The application picks one of two durable stores at each start. When the first choice failed
  once, the start used the other, and the project index was then brought in line with that one. The
  records of every project in the first store were removed.
- Section 5.9 of the session specification says that a stuck save must not stop the user from
  deleting another project to free space. Section 5.6 has a delete save the open project first, and
  the code refused the delete when that save failed.

## Decision

1. **An empty asset file is a missing asset.** The file port gives the size of a file, and the
   asset cache answers "not here" for 0 bytes. A save or an import then writes the asset again, a
   folder project reads it from the shared pool, and an export reports it. A failed write also
   removes the empty file that it made.

2. **The start tries the origin private file system three times,** 100 ms apart, before it uses
   IndexedDB.

3. **Each project stays in the store that holds it, and a start on the file system reads both.** One
   port spans the two stores. It sends the path of each project to the store that has it. New
   projects and new assets go to the file system. An asset is read from there first and from
   IndexedDB when it is missing. If both stores hold the same project id, which can happen because
   older builds used one fixed id, the project in IndexedDB gets a second card under
   `<id>-other-store`. That name is a valid project id, so the card has an address that a reload
   keeps. If the name is taken or too long, the port picks another valid one, and it picks the same
   one at each start. A delete of the project in the file system leaves an empty file
   `.kept-for-other-store` in its directory, so that the name stays taken and the project in
   IndexedDB keeps its `-other-store` address at later starts.

   A start on IndexedDB alone uses the same names. For that, a start that reads both stores
   notes in the browser which second name stands for which id of IndexedDB, in a key of its own
   beside the mark of decision 4. It writes the note also when no project has a second name, adds a
   name that it assigns later in the page at once, and leaves the note as it was when it cannot
   read IndexedDB. A start on IndexedDB alone lists, opens, saves, and deletes each noted project
   under its second name. The plain id then means the project in the file system, which this start
   cannot reach: its card keeps its name and says so, and neither an open nor a delete under that
   id acts on IndexedDB. When the tab on IndexedDB alone found the second name in the note at its
   start, it takes the same lock for that project as a tab that reads both stores.

   A profile from before the note has none, and a browser can refuse to give it or give text that
   is not a note. While projects may be missing, such a start cannot tell whether both stores hold
   an id. The one id that both can hold is `current`, which older builds used for every project,
   since every other id is random. So until a start reads both stores, a delete of `current` is
   refused as one whose storage did not answer.

4. **While a store does not answer, nothing about its projects is forgotten.** The workspace says
   that projects may be missing. Until a start on which every store answers, the index keeps the
   records of projects that are not listed, and their cards say "The storage of this project did
   not answer. Reload the page to try again." An open of a project that has a record gives the same
   reason in the existing dialog. An id with no record is not stored in this browser, and the page
   says so as before. When the index fell back to memory, its records are lost, so an open of any
   id that is not found gives the reason of the storage instead. An export of a project that is not
   open gives the same reasons as its open. The start does not make an empty project under the id
   of a project that did not answer. In that dialog, the advice to reload and a "Reload page"
   control take the place of "Try again" and Export, because the app looks for a store only at a
   start. A delete removes no asset during that time, since a project that is not listed may use it.

   Some browsers offer the origin private file system and refuse it at every start (ADR-0003), so a
   failed start alone is no reason to expect projects there. A start on the file system therefore
   leaves a mark in the browser. After a failed start the workspace says that projects may be
   missing when that mark is there. Without a mark it looks at the index: a record of a project that
   IndexedDB does not hold gives the same answer, and otherwise the browser is marked as one that
   has never used the file system, until a start on it succeeds.

   The index is the one that the session ports hold. The ports builder makes it first and gives it
   to the lookup of the storage in `app/resolve-project-store.ts`, which passes it to `storage/` and
   reads nothing from it. An index that fell back to memory at this start tells nothing about
   earlier projects, so the workspace then says that projects may be missing. The lookup is the only
   file of `app/` beside the ports builder that may name the type of the index (ADR-0212).

5. **The IndexedDB store opens again when the browser closes its connection.** An operation whose
   transaction could not start runs once more on a new connection. A write that failed for another
   reason, a full disk for example, is not repeated.

6. **A tracing image that could not be stored is placed, with a notice.** The user can trace on it at
   once, and the notice says that a reload or the opening of another project loses it, and how to
   store it.
   Loading the same image again then stores its bytes and places no second copy, since the user may
   have calibrated the first one and traced on it. A second copy is still placed when the image is
   already stored, when the target floor has none, when no decoded bitmap is left from an earlier
   load (after a reload, say), or when the store cannot say whether it holds the bytes and the new
   write works.

   The decoded images belong to the session of the open project and not to the mounted editor. A
   visit to the Projects page, where the user frees storage, therefore keeps the image, and loading
   it again stores it with no second copy. The image goes when the session ends: on a reload, when
   another project is opened in its place, or when a recovery copy of this one is restored.

7. **The Sub-purpose field stores its text when the focus leaves it,** like the Name field beside it.

8. **A flight of steps keeps its place in plan when a drag folds a porch bay flat.** It moves to the
   merged edge that runs there. Only a flight on a side with no length left goes.

9. **A write takes the project as it is when the write starts.** The committed project is the live
   object while no transaction is open, and that identity stays, because the leave warning relies
   on it. Code that keeps the project across a wait takes a copy first. A shallow copy is enough,
   since a command replaces parts of the project and never changes them in place.

10. **A workspace project with an empty plan file and a readable snapshot counts as never saved.**
    The rule of ADR-0240 for the start then applies to it, and the start offers its recovery. That
    open removes the empty file under the project's lock, so a user who discards the recovery is not
    shown a project that did not open at the next start. If the file cannot be removed, the first
    save replaces it without a backup and without a notice. A snapshot is readable when it decodes;
    a file with the name of a snapshot is not enough. With no such snapshot, the file stays, the
    project did not open, and the dialog says so.

11. **A failed save does not refuse a delete.** Another project is deleted while the open one stays
    open with its changes, and its save is tried again after the removal. For the asset count, an
    open project that the workspace lists then uses both what its live document names and what its
    stored file names. One that was never stored, or that lives in a folder, has no file in the
    workspace and counts by its live document alone. The open project can be deleted too, and its unsaved changes go with it. "Remove from list" for a
    folder project still needs the save, because it frees no space.

## Consequences

- Note of 2026-12-25: the first save into the browser store asks the browser to keep the storage.
  When the browser refuses the request or has no `persist`, it may still delete the projects when
  disk space is low.
- The start on the file system also opens the IndexedDB database when one exists. An older tab that
  holds this database can delay the start by up to three seconds. A browser that does not even say
  which databases exist can add three more. The start then goes on with the file system alone and
  treats the other projects as not reachable.
- After a failed start, a project that was deleted in another tab can keep its card until the next
  good start.
- A browser that used the file system once and can never open it again keeps the cards of those
  projects, and its deletes free no assets. The projects may still be there, and nothing tells the
  application that they are not. The same holds for the assets on a browser where the file system
  works and IndexedDB always refuses.
- A project whose record an earlier build removed is reported as not stored while its store does not
  answer. It is listed again at the next good start.
- An asset that no project uses can stay in the pool after a delete made while a store did not
  answer. Nothing collects it later.
- A user who deletes the open project while its changes cannot be saved cannot get them back, also
  when the removal then fails.
- The directory of a deleted project that had a namesake in IndexedDB stays in the file system, also
  after the other project is deleted. It is not listed as a project and is not offered for recovery.
- When the file that keeps the name cannot be written, the delete still succeeds. The other project
  can then be listed under the plain id at the next start.
- A browser profile without the note of the second names cannot delete the project `current` while
  projects may be missing, and if its file system never opens again, it cannot delete it at all.
  Its other projects can be deleted.
- An older profile can have `current` in both stores, no other project in the file system, and no
  start that ever listed the two stores together. Its index then names nothing that IndexedDB
  lacks, and no mark is there, so a start without the file system expects no missing project
  (decision 4). It shows the project of IndexedDB under `current` and deletes it on request.
  The project in the file system stays.
- A tab that started on IndexedDB alone without a note of the second name, because the profile had
  none, the browser did not give it, or the name was assigned after that start, opens the project of
  IndexedDB as `current`. A tab on both stores opens it as `current-other-store`. The two take
  different locks, so both can have it open and write to it.

## Alternatives considered

- **Take the second names from the project index.** A record says what a project was called, not
  which store holds it, and a second name that had to be counted on looks like the id of a third
  project.
- **Move the projects of IndexedDB into the file system at a good start.** One store would be
  simpler afterward. The move needs room for a second copy, which a full disk does not have, and a
  lock on every project. It could also end halfway.
- **Keep the store of the first start for good.** A browser that cannot open the file system again
  would then show no project at all, and projects stored on the other backend before the change would
  still be out of sight.
- **Treat every failed start as one that may miss projects.** A browser that always refuses the file
  system would then never free an asset, and every unknown address would blame the storage.
- **Return a copy from the committed project each time.** The leave warning compares that object
  with the live project to see an open transaction, and three test files hold the identity in place.
- **Refuse to place an image that could not be stored.** The user would lose the tracing session
  over a problem that a second load can solve.
- **Start an empty project over an empty plan file with no snapshot.** The user would not learn that
  a project had been there.
