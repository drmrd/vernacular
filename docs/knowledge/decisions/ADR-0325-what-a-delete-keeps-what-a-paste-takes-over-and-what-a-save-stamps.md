---
slug: decisions/ADR-0325-what-a-delete-keeps-what-a-paste-takes-over-and-what-a-save-stamps
title: 'ADR-0325: What a delete keeps, what a paste takes over, and what a save stamps'
type: decision
tags: [storage, session, assets, recovery, undo-redo, clipboard, file-format, migrations, data-loss]
related:
  [
    decisions/ADR-0029-schema-registry-migration-framework,
    decisions/ADR-0040-clipboard-and-transforms,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0188-project-id-address-and-index-record,
    decisions/ADR-0214-a-save-keeps-a-newer-stored-file-and-writes-beside-it,
    decisions/ADR-0244-a-recovery-copy-of-a-project-that-did-not-open-opens-as-a-new-project,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
  ]
sourceFiles:
  [
    docs/specs/2026-11-15-session-layer-and-document-identity.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/clipboard/clipboard.ts,
    core/commands/dispatcher.ts,
    core/format/codec/encode-document.ts,
    core/migrations/migrate.ts,
    editor/plan/selection-key-actions.ts,
    session/flows/asset-users.ts,
    session/flows/delete-project.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0325: What a delete keeps, what a paste takes over, and what a save stamps

## Status

Current. It amends rule 7 of section 5.6 in the session layer specification and section 7 of the
format specification. The schema does not change, and no revision is added. The choices marked as
defaults were made without an owner decision and are open to change.

## Context

Projects in the browser share one pool of assets. Deleting a project removes the assets that no other
project uses, and the index records answer which those are. A record lists the assets of the saved
document only. Another project can still need an image that its document no longer names: a recovery
copy or a backup of it names the image, or an undo in the open project brings the image back. The
delete removed such an image from the pool, and nothing could restore it.

A paste copied every field of a wall as it stood. A project from a newer build can hold a field that
this build does not know, which ADR-0178 allows under a higher revision. Pasting that wall into an
ordinary project stored the unknown field under this build's own revision, and the project was then
refused at the next open.

A save wrote only the schema revision into `meta`. `appVersion` kept naming the build that created the
project, although the format specification says it records the application that wrote the file.
`registryVersions` stayed empty, and the migration code skipped every registry that the file does not
name. The first registry migration would have skipped every project made before it.

## Decision

### What a delete keeps

1. A delete removes an asset from the shared pool only when none of these names it:
   - the document of another project in the workspace, by its index record
   - a recovery copy or a backup of another project in the workspace
   - a recovery copy or a backup of a project that has no document, whether or not this build can
     open it (a second document file without a main one counts as such a copy)
   - a step that the open project can undo or redo
   - the user's library
2. The copies are read at the time of the delete, and only while some asset is still a candidate for
   removal. The index record does not change. A list of the copies in the record would have to be
   rewritten at each snapshot, and it could be stale when the delete reads it.
3. Every `contentHash` in a copy counts, wherever it stands. A backup can be at an older schema
   version, where the references are in other places. Counting one too many keeps a file, and
   counting one too few loses it.
4. When it is not known what a project needs, the delete removes no asset. A copy that cannot be read
   or listed, or that is not a JSON object, puts its project in that state. A project that is open in
   another tab does too, because its undo steps cannot be read from here. An empty file is not a
   copy.
5. The deleted project's own copies go with it. An asset that only those copies named stays in the
   pool until the sweep of orphaned assets exists (issue #716).

### What a paste takes over

6. A copy records the schema version of the project it came from and the revision that a save of
   that project would write: the project's own or this build's, whichever is higher. The open
   project can hold a lower one or none, because a save stamps only the bytes it writes. A
   clipboard text without them counts as one whose revision is not known.
7. A paste keeps fields that this build does not know only when three things hold: the revision of
   the source is known, it is above this build's own revision, and the project that receives the
   fields is at the source's revision or a higher one. The revision of the receiving project is also
   the one that a save would write. ADR-0178 allows unknown fields only above the build's revision;
   at or below it, the next open refuses them. A copy that names this build's revision or a lower one
   cannot have got such a field from the format, so the field is left out even when the receiving
   project is newer: the build that knows that project's revision would refuse it. A project at this
   build's own revision never takes one, and copying within one newer project loses nothing.
8. Otherwise the paste leaves those fields out and says so in one sentence (default). Refusing the
   paste would cost the user the whole wall for a field that this build cannot show. Data under
   `extensions` is always kept.
9. A paste is refused, with a sentence and no change to the project, when the entities still fail the
   format check, or when the source has another schema version. A version changes the meaning of
   fields, and a paste has no migration.

### What a save stamps

10. Every save, recovery copy, and export writes the version of the running application into
    `meta.appVersion`. The bytes of a file that is only read stay as they are. The codec takes the
    version as an option, so `core/` does not read the package version.
11. Every write records in `meta.registryVersions` the current version of each registry that has a
    migration step. A registry without steps is at version 0 and is not listed. A stored version
    higher than the build's is kept.
12. On open, a registry that the file does not name is at version 0, and its migrations run from
    there. No registry has a migration step yet, so the map stays empty today and no stored file
    changes on open.

## Consequences

- Deleting a project takes longer when it has assets of its own, because the copies of the other
  projects are read. A project keeps few copies, and a delete is rare.
- One damaged copy, or one project open in another tab, leaves the assets of a deleted project in the
  pool. That costs space until the sweep exists.
- A browser without the lock API cannot say that another tab has a project open. A delete there can
  still remove an image that only an undo in the other tab would bring back.
- A clipboard text from an earlier build has no revision, so unknown fields are left out of it.
- Two saves of the same project by two builds differ in `appVersion`.
