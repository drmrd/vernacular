---
slug: decisions/ADR-0305-a-release-publishes-short-notes-with-the-full-list-attached
title: 'ADR-0305: A release publishes short notes with the full list attached'
type: decision
tags: [tooling, ci, release, release-please, changelog, github-actions]
related: [decisions/ADR-0221-deterministic-policy-is-checked-in-ci]
sourceFiles:
  [
    .github/workflows/release-please.yml,
    .github/workflows/ci.yml,
    release-please-config.json,
    CHANGELOG.md,
    ci-coupling.json,
    package.json,
    scripts/release/changelog-section.mjs,
    scripts/release/release-notes.mjs,
    scripts/release/prepare-release.mjs,
    scripts/release/preview-release-notes.mjs,
    scripts/release/publish-release.mjs,
    scripts/release/release-github.mjs,
    scripts/release/release-git.mjs,
    scripts/release/command-output.mjs,
  ]
status: current
updated: 2026-12-24
---

# ADR-0305: A release publishes short notes with the full list attached

## Status

Accepted. Issue #1785. It adds a step to the `policy` job of
[[ADR-0221-deterministic-policy-is-checked-in-ci]]; the rules of that job do not change.

## Context

GitHub refuses release text over 125,000 characters. The notes that release-please generated for
0.5.0 had 343,127, so the run on `main` failed after the release pull request (#1682) was merged.
The tag `v0.5.0` existed, no release did, and the pull request kept the label
`autorelease: pending`. The release was then made by hand.

The workflow uses `googleapis/release-please-action@v4`, which resolves to 4.4.1 and runs
release-please 17.3.0. In that version:

- The release text is the text of the merged pull request. When that text is over 65,536
  characters, release-please keeps it in `release-notes.md` on a side branch and reads it back. That
  gets it past the limit on pull request text and does nothing about the limit on release text.
- No setting shortens the release text alone. `changelog-sections` can hide a section, but it hides
  it in `CHANGELOG.md` too, so the full list would be gone.
- With `skip-github-release: true` the action only keeps the release pull request up to date. While
  a merged release pull request still has the label `autorelease: pending`, it opens no new one.

Two facts about the size. In 0.5.0 the 284 features and 232 bug fixes took 89,469 characters, so
hiding the other sections would have been enough that time but not for a release half as large
again. And GitHub no longer displays our changelog: at `v0.4.0` it had 995,406 bytes, at `v0.5.0`
1,338,304, and the file page shows no text for either. A link to it does not take a reader to the
list.

This repository has immutable releases turned on. Once a release is published, its tag and its
files are fixed. GitHub does let the title and the text be edited later, but text that is too long
never gets that far, and a file cannot be added later. So the notes and the attached file both
have to be ready before publishing.

## Decision

1. **Release-please keeps the pull request, and a script of ours publishes.** The action runs with
   `skip-github-release: true`. A job before it runs `scripts/release/publish-release.mjs`, which
   finds each merged pull request with the label `autorelease: pending`, publishes its release at
   the merge commit, and changes the label to `autorelease: tagged`. Release-please finds the
   release and the label as if it had made them.

2. **The notes hold what a user would notice.** They have the summary, the version heading with its
   comparison link, any breaking changes, the features, the bug fixes, and the performance changes.
   Refactoring, documentation, tests, build, CI, and chores stay in the full list.

3. **The full list is a file attached to the release.** It is the whole section of the version from
   `CHANGELOG.md`, named `vernacular-<version>-changes.md`, and the notes link to it under the
   version heading. `CHANGELOG.md` itself keeps every section.

4. **The notes stop at 120,000 bytes of UTF-8.** No way of counting characters gives more than the
   number of bytes, so GitHub's count cannot be higher than ours. The 5,000 left over allow a
   correction, or a late summary, after publishing. When the notes are longer, the longest list
   loses its last entry, again and again, until they fit. Each shortened list ends with the number
   of entries left out and a link to the full list. The summary and the breaking changes are never
   cut. If the notes are still too long when the other lists have no entries left, the script stops
   with an error.

5. **The hand-written summary is a file on `main`.** It is `docs/release-notes/<version>.md` and it
   lands in an ordinary pull request before the release. Release-please rewrites the release pull
   request, its branch and its text, on each push to `main`, so a summary written there would be
   lost. A release without the file still publishes; the check in decision 6 warns about it.

6. **A release pull request shows its notes before the merge.** The `policy` job runs
   `scripts/release/preview-release-notes.mjs` when the branch starts with `release-please--`. It
   builds the notes with the same code, writes them to the job summary, and fails if they cannot be
   built. `pnpm release:notes` does the same on a computer.

7. **Publishing can be tried without a release.** `publish-release.mjs --rehearse <pull request>`
   reads the pull request, the files at its merge commit, and the state of the tag, and prints what
   it would publish. It writes nothing. Starting the Release Please workflow by hand runs the same
   rehearsal on GitHub's runner.

8. **A run can be repeated.** If the release is already published from the merge commit, the script
   only changes the label. If the tag exists without a release, as it did for 0.5.0, the script
   publishes at that tag. If the tag is on another commit, the script stops, because a published
   tag cannot be moved.

9. **`gh release create` uploads before it publishes.** Given a file, it makes a draft, uploads the
   file, publishes the draft, and deletes the draft if either step fails. That is the order GitHub
   recommends for immutable releases.

## Alternatives considered

**Hide sections in `release-please-config.json`.** One line of configuration. It takes the entries
out of `CHANGELOG.md`, and it fails again on a larger release.

**Let release-please make a draft, then edit it.** The draft goes through the same length check, so
it fails in the same place.

**Rewrite the text of the merged pull request before release-please reads it.** This would keep
release-please as the publisher. It depends on the undocumented form of that text, and there is no
point at which to attach the full list.

**Use notes that GitHub generates from merged pull requests.** They are short, but one pull request
here often holds a dozen features, and its title names only the batch.

**Link to `CHANGELOG.md` at the tag.** GitHub does not display a file of this size.

**Commit one changelog file per release.** GitHub displays a file of 343 KB, so this would read
well in the browser. Release-please writes one changelog file, and `main` accepts only pull
requests, so each release would need a second pull request.

## Consequences

- We own the scripts in `scripts/release/` and their tests. They need no installed packages, so the
  publish job installs nothing.
- Release-please no longer comments on the release pull request with a link to the release.
- A reader downloads the full list instead of reading it in the browser. The comparison link in the
  heading still opens the commits.
- `CHANGELOG.md` still grows with each release and GitHub still does not display it. That is a
  separate change.
- The write calls run for the first time at the next release. The rehearsal checks everything
  before them, and a draft release can check the length and the upload without making a tag.
