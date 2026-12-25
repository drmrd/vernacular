# Keep Release Notes Short Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** Merging a release pull request publishes the release without a manual step, however many commits it holds. The notes have room for a hand-written summary, and the full list of changes is attached to the release (issue #1785).

**Architecture:** Release-please keeps the release pull request and no longer publishes. A script finds the merged release pull request by its label, builds the notes and the full list from the files at the merge commit, publishes both in one step, and changes the label. The same code previews the notes on the open release pull request and rehearses a past release.

**Tech Stack:** Node 22 `.mjs` scripts with JSDoc types and Node built-ins only, `gh`, `git`, GitHub Actions, Vitest.

**Design:** `docs/knowledge/decisions/ADR-0305-a-release-publishes-short-notes-with-the-full-list-attached.md`. Read it first; "decision N" means its numbered decisions.

## Global Constraints

- All new code is in `scripts/release/`. The scripts import only `node:` modules, each other, and `scripts/policy-check/git-input.mjs` (for `GIT_OUTPUT_LIMIT_BYTES`; it has no imports of its own). The publish job installs no packages.
- `.mjs` with JSDoc types. ESLint does not enforce the size limits on `.mjs`, so hold them by hand: 40-line functions, 300-line files, 3 parameters, named constants.
- Each command script exports its `run...` function and a `defaultDeps...` factory. Only the direct-invocation block at the bottom reads `process.argv` and sets the exit code, in the form of `scripts/ci/decide.mjs` (`green:proof` leaves out only that block).
- `CHANGELOG.md`, `release-please-config.json`, and `.release-please-manifest.json` do not change.
- No em-dashes in new text; US spelling. Conventional Commits, subject at most 100 characters, no milestone tags, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). This worktree has no `node_modules` yet: run `pnpm install --frozen-lockfile` once before cycle 1.
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- No test and no cycle writes to GitHub. ADR number: only ADR-0305.

## Facts this plan relies on (checked 2026-12-24)

- The action is 4.4.1 and logs release-please 17.3.0. The failed run is 51648826693: `body is too long (maximum is 125000 characters)`.
- The 0.5.0 section of `CHANGELOG.md`: 284 features, 232 bug fixes, 568 refactoring, 133 documentation, 759 tests, 7 build, 3 CI, 1 chores. Features, bug fixes, and the version heading are 89,556 characters, so the 0.5.0 notes fit without a cut.
- A version heading is `## [0.5.0](<compare url>) (2026-12-24)`; the first release has `## 0.1.0 (2026-06-02)`. An entry starts with `* ` at the start of a line. Release-please puts breaking changes first, under `### ⚠ BREAKING CHANGES`; no release here has had that heading yet.
- `CHANGELOG.md` is 1,338,304 bytes. `execFileSync` stops at 1 MiB of output by default, so reading the file through `git show` needs a larger `maxBuffer`.
- The GraphQL queries of cycle 9 were run against the repository and gave the expected answers, also for a tag that does not exist (both fields `null`, exit 0). `gh pr list --label` goes through the search index, which can lag behind a merge, so the script does not use it.

## Review Focus

1. The label changes only after the release is published, and `tagged` is added before `pending` is removed. A run that stops anywhere can be repeated (cycles 6, 7, 9).
2. The release targets the merge commit of the pull request, not the head of `main` (cycles 6, 9).
3. The length is counted in UTF-8 bytes over the whole text, the "more" lines included (cycle 3).
4. A rehearsal calls no method that writes (cycle 8).
5. In the workflow, publishing runs before release-please, and a rehearsal cannot cancel a waiting publish run (cycle 10).

---

## Part A: the notes

### Cycle 1: Read the section of one version from the changelog

- **Behavior:** the changelog text and a version give the heading, the text, and the grouped entries of that version.
- **Test file:** `scripts/release/changelog-section.test.mjs`.
- **Implementer may touch:** new `scripts/release/changelog-section.mjs`.
- **Public signatures:**

```js
/**
 * @typedef {{ title: string, entries: string[] }} ChangeGroup   title without '### '; entries keep '* '
 * @typedef {{ heading: string, text: string, groups: ChangeGroup[] }} ChangelogSection
 *   text is the whole section, heading included, trimmed
 */
/** @param {string} changelog @param {string} version @returns {ChangelogSection} */
export function changelogSection(changelog, version)
```

- **RED cases:**
  1. The first of three versions, a middle one, and the last one each give their own heading and entries and nothing of a neighbor.
  2. Groups come in the order of the changelog, with their titles (`⚠ BREAKING CHANGES`, `Features`, `Tests`).
  3. The heading without a link (`## 0.1.0 (2026-06-02)`) is found.
  4. `0.5.0` does not match `0.5.01` or `10.5.0`, and the dots match only dots (`0x5x0` is not a match).
  5. A breaking change whose text runs over several lines, a blank line among them, is one entry without trailing blank lines.
  6. A last section `## [Unreleased]` is not part of the version above it.
  7. A version that is missing throws `CHANGELOG.md has no section for version 9.9.9`.
- **Fixtures and sweeps in the same RED step:** new `scripts/release/release-test-support.mjs` with `changelogText(versions)`, which writes sections in the exact shape of release-please (two blank lines before each `###`, entries as `* text ([5b5c000](https://github.com/drmrd/vernacular/commit/<40 hex>))`). Cycles 2 to 9 use it. No sweep.
- **GREEN approach:** find the heading line, cut at the next line that starts with `## [` or `## ` and a digit, split at the `### ` lines, then at the lines that start with `* `.
- **Commits:** `test: read the changes of one version from the changelog` / `feat: read the changes of one version from the changelog`
- [ ] RED, GREEN, BLUE

### Cycle 2: The notes hold the summary, the main changes, and the link to the full list

- **Behavior:** a section, an optional summary, and the address of the full list give the release text.
- **Test file:** `scripts/release/release-notes.test.mjs`.
- **Implementer may touch:** new `scripts/release/release-notes.mjs`.
- **Public signatures:**

```js
export const NOTES_LIMIT_BYTES = 120_000
export const PUBLISHED_GROUP_TITLES // ['⚠ BREAKING CHANGES', 'Features', 'Bug fixes', 'Performance']
/**
 * @typedef {{ section: import('./changelog-section.mjs').ChangelogSection, summary?: string,
 *   fullListUrl: string, limitBytes?: number }} NotesInput   limitBytes defaults to NOTES_LIMIT_BYTES
 * @typedef {{ text: string, omitted: number }} ReleaseNotes  omitted: entries left out for length
 */
/** @param {NotesInput} input @returns {ReleaseNotes} */
export function composeReleaseNotes(input)
```

- **The exact text** (one blank line between blocks, one newline at the end; without a summary it starts at the heading):

```text
<the summary, trimmed>

## [0.6.0](<compare url>) (2027-01-15)

These are the features, bug fixes, and performance changes. The [full list of changes](<fullListUrl>) is attached to this release.

### Features

* first entry
* second entry

### Bug fixes

* third entry
```

- **RED cases:**
  1. The whole text for a section with features, bug fixes, refactoring, and tests, with a summary: equal to the form above; `omitted` is 0.
  2. No summary, an empty one, and one of only spaces and newlines each start at the heading.
  3. Refactoring, documentation, tests, build, CI, and chores do not appear.
  4. Breaking changes come first and performance changes appear.
  5. A section with only refactoring gives the heading and the sentence, and no group.
  6. The titles of the types `feat`, `fix`, and `perf` in `release-please-config.json` are all in `PUBLISHED_GROUP_TITLES` (the test reads the real file, so a renamed section fails here).
- **Fixtures and sweeps:** none.
- **GREEN approach:** filter the groups by title and join the blocks. No shortening yet: `limitBytes` arrives with cycle 3, so leave it out of the code.
- **Commits:** `test: put the summary, the main changes, and the full list link in release notes` / `feat: put the summary, the main changes, and the full list link in release notes`
- [ ] RED, GREEN, BLUE

### Cycle 3: Notes over the limit lose entries from the longest list

- **Behavior:** decision 4. While the text is over the limit in UTF-8 bytes, the group with the most entries left, the breaking changes aside, loses its last entry; at equal counts the later group does. A shortened group ends with one more line: `* 14 more are in the [full list of changes](<fullListUrl>).`, or `* 1 more is in the [full list of changes](<fullListUrl>).`
- **Test file:** `scripts/release/release-notes-length.test.mjs`.
- **Implementer may touch:** `scripts/release/release-notes.mjs`; new `scripts/release/shorten-groups.mjs` if the file gets crowded.
- **Public signatures:** `composeReleaseNotes` and `NOTES_LIMIT_BYTES` as in cycle 2.
- **RED cases:**
  1. 1,500 features and 900 bug fixes of about 175 characters with a 2,000-character summary: the text is at most `NOTES_LIMIT_BYTES` and at least `NOTES_LIMIT_BYTES - 500`; the summary is whole; the kept entries of each group are its first ones; kept plus "more" equals the original count in each group; `omitted` is their sum.
  2. The two groups of case 1 keep the same number of entries, give or take one.
  3. 1,500 features and 5 bug fixes: all 5 bug fixes stay, with no "more" line in that group.
  4. A text of exactly `limitBytes` is not cut; with `limitBytes` one byte smaller it is.
  5. Entries of accented letters: the count is in bytes, not in characters.
  6. One entry left out gives the singular line.
  7. 500 breaking changes with 1,500 features, all of about 175 characters: every breaking change stays and has no "more" line, although fewer features than breaking changes are left.
  8. Each of these throws `The summary and the breaking changes do not fit in release notes of 120000 bytes`: a summary longer than the limit; 800 breaking changes and no other group; a summary and breaking changes that fit alone but not together, with features beside them.
- **Fixtures and sweeps:** none.
- **GREEN approach:** keep the number of entries per group and the byte sizes, take entries away by arithmetic, and render at the end. A full render per dropped entry is too slow for thousands of entries. The size of a "more" line changes with its digits; count it, do not estimate it. Breaking changes are not a group that can be shortened. Stop with the error when every group that can be shortened has no entries left and the text, "more" lines included, is still over the limit. A "more" line can be longer than the entry it replaces, so one removal can make the text longer.
- **Commits:** `test: shorten release notes that are too long for GitHub` / `feat: shorten release notes that are too long for GitHub`
- [ ] RED, GREEN, BLUE

### Cycle 4: A release is prepared from the files of a commit

- **Behavior:** a file reader and the repository name give everything a release needs.
- **Test file:** `scripts/release/prepare-release.test.mjs`.
- **Implementer may touch:** new `scripts/release/prepare-release.mjs`.
- **Public signatures:**

```js
/**
 * @typedef {(path: string) => string | undefined} ReadReleaseFile   undefined when the file is absent
 * @typedef {{ version: string, tag: string, notes: string, omitted: number,
 *   summaryPath: string, hasSummary: boolean, fullList: { name: string, text: string } }} PreparedRelease
 */
/** @param {{ readFile: ReadReleaseFile, repository: string }} input @returns {PreparedRelease} */
export function prepareRelease(input)
```

- **RED cases:**
  1. `package.json` with version 0.6.0 gives `version` `0.6.0`, `tag` `v0.6.0`, and the notes of the 0.6.0 section.
  2. The notes link to `https://github.com/drmrd/vernacular/releases/download/v0.6.0/vernacular-0.6.0-changes.md` for the repository `drmrd/vernacular`, and `fullList.name` is `vernacular-0.6.0-changes.md`.
  3. `fullList.text` is `# Vernacular 0.6.0: full list of changes`, a blank line, and the whole section with its tests and refactoring, ending in one newline.
  4. `docs/release-notes/0.6.0.md` is used as the summary: it is at the top of the notes, `hasSummary` is true, `summaryPath` is that path.
  5. Without that file, or with one that holds only spaces and newlines, `hasSummary` is false and `summaryPath` still names it.
  6. No `package.json` or no `CHANGELOG.md` throws `package.json is missing` or `CHANGELOG.md is missing`.
- **Fixtures and sweeps:** add `releaseFiles({ version, summary, changelog })` to `release-test-support.mjs`; it returns a `ReadReleaseFile` over a plain object.
- **GREEN approach:** compose cycles 1 to 3.
- **Commits:** `test: prepare a release from the files of a commit` / `feat: prepare a release from the files of a commit`
- [ ] RED, GREEN, BLUE

### Cycle 5: The notes can be previewed before a release

- **Behavior:** decision 6. `pnpm release:notes` builds the notes from the files in the current folder and shows them. The `package.json` script arrives in cycle 10; here the script file runs.
- **Test files:** `scripts/release/preview-release-notes.test.mjs` (with fake dependencies), `scripts/release/command-output.test.mjs` (case 5), and `scripts/release/preview-release-notes-direct-run.test.mjs` (the script file started with `node` in a scratch folder, in the form of `scripts/ci/retry-warning-direct-run.test.mjs`).
- **Implementer may touch:** new `scripts/release/preview-release-notes.mjs`, new `scripts/release/command-output.mjs`.
- **Public signatures:**

```js
/**
 * @typedef {{ readFile: import('./prepare-release.mjs').ReadReleaseFile, repository: string,
 *   writeNotes: (markdown: string) => void, log: (line: string) => void }} PreviewDeps
 */
/** @param {PreviewDeps} deps @returns {void} throws when the notes cannot be built */
export function runPreviewReleaseNotes(deps)
/** @param {{ cwd: string, env: Record<string, string | undefined>, print: (text: string) => void }} input
 *  @returns {PreviewDeps} */
export function defaultPreviewDeps(input)

// command-output.mjs: one line each, `::error title=<title>::<message>` and `::warning title=<title>::<message>`
/** @param {string} title @param {string} message @returns {string} */
export function errorLine(title, message)
/** @param {string} title @param {string} message @returns {string} */
export function warningLine(title, message)
```

- **RED cases:**
  1. `writeNotes` gets the notes of `prepareRelease`, and one log line says `Release notes for v0.6.0: 91234 of 120000 bytes, 0 entries left to the full list` with the real numbers.
  2. With a summary there is no warning. Without one, a log line is `::warning title=Release notes::No summary. To add one, write docs/release-notes/0.6.0.md.`
  3. `defaultPreviewDeps`: `readFile` reads below `cwd` and gives `undefined` for a missing file; `repository` is `GITHUB_REPOSITORY`, or `drmrd/vernacular` when it is not set; `writeNotes` appends to the file `GITHUB_STEP_SUMMARY` when it is set, and prints otherwise.
  4. Direct run: exit 0 with the notes on stdout; exit 1 with `::error title=Release notes::CHANGELOG.md has no section for version 9.9.9` and no stack trace.
  5. An error whose message has two lines and a percent sign is printed as one `::error` line with `%0A` and `%25`: `errorLine('Release', 'one 5%\ntwo\n')` gives `::error title=Release::one 5%25%0Atwo`. A carriage return gives `%0D`, and `warningLine` follows the same rule.
- **Fixtures and sweeps:** none.
- **GREEN approach:** `command-output.mjs` holds what cycles 8 and 9 use too: the default repository, the writer for the job summary, and the form of the error and warning lines, with `%`, carriage return, and newline written as `%25`, `%0D`, and `%0A`. Trim the message first, and replace `%` before the other two. A GitHub Actions command ends at the first newline, and the message of a failed `execFileSync` has the reason from `gh` on the lines after the command. `scripts/policy-check/report.mjs` and `scripts/ci/retry-warning.mjs` escape in the same way, but neither exports its function.
- **Commits:** `test: preview the notes of the next release` / `feat: preview the notes of the next release`
- [ ] RED, GREEN, BLUE

## Part B: publishing

The script talks to GitHub and git through two small ports, so cycles 6 to 8 run on fakes and cycle 9 pins the real commands.

```js
/**
 * @typedef {{ number: number, title: string, mergeCommit: string }} MergedPullRequest
 * @typedef {{ published: boolean, tagCommit: string | undefined }} ReleaseState
 * @typedef {{ tag: string, commit: string, notes: string, fullList: { name: string, text: string } }} NewRelease
 * @typedef {{
 *   findWaitingPullRequests: () => MergedPullRequest[],
 *   findPullRequest: (number: number) => MergedPullRequest,
 *   findRelease: (tag: string) => ReleaseState,
 *   publishRelease: (release: NewRelease) => void,
 *   markReleased: (number: number) => void,
 * }} ReleaseGithub
 * @typedef {{ readFileAt: (commit: string, path: string) => string | undefined }} ReleaseGit
 * @typedef {{ github: ReleaseGithub, git: ReleaseGit, repository: string,
 *   writeNotes: (markdown: string) => void, log: (line: string) => void }} PublishDeps
 */
```

### Cycle 6: A merged release pull request is published and marked as released

- **Behavior:** decision 1, the usual case.
- **Test file:** `scripts/release/publish-release.test.mjs`.
- **Implementer may touch:** new `scripts/release/publish-release.mjs`.
- **Public signatures:** the types above, and:

```js
/** @param {readonly string[]} argv @param {PublishDeps} deps @returns {void} throws when a release cannot be published */
export function runPublishRelease(argv, deps)
```

- **RED cases:**
  1. One waiting pull request: `publishRelease` gets the tag, the merge commit, the notes, and the full list that `prepareRelease` gives for the files at the merge commit; then `markReleased` gets the number; the log says `Published v0.6.0 from pull request #1900`.
  2. `publishRelease` runs before `markReleased`.
  3. The files are read at the merge commit (the fake has other text at another commit).
  4. No waiting pull request: nothing is written and the log says `No merged release pull request is waiting`.
  5. Two waiting pull requests are published in the order they are found.
  6. When `publishRelease` throws, the error passes through, `markReleased` is not called, and a second waiting pull request is not touched.
- **Fixtures and sweeps:** add `fakeGithub(options)` and `fakeGit(filesByCommit)` to `release-test-support.mjs`. `fakeGithub` records each writing call in order in `calls`, and `findRelease` gives `{ published: false, tagCommit: undefined }` unless told otherwise.
- **GREEN approach:** a loop over the waiting pull requests around `prepareRelease`. `findRelease` is not used yet.
- **Commits:** `test: publish the release of a merged release pull request` / `feat: publish the release of a merged release pull request`
- [ ] RED, GREEN, BLUE

### Cycle 7: A stopped run can be repeated, and a tag on another commit stops it

- **Behavior:** decision 8.
- **Test file:** `scripts/release/publish-release-again.test.mjs`.
- **Implementer may touch:** `scripts/release/publish-release.mjs`.
- **Public signatures:** as in cycle 6.
- **RED cases:**

| Release published | Tag                 | Result                                                                                       |
| ----------------- | ------------------- | -------------------------------------------------------------------------------------------- |
| yes               | on the merge commit | no `publishRelease`; `markReleased`; log `v0.6.0 is already published`                       |
| no                | on the merge commit | `publishRelease`, then `markReleased` (the state 0.5.0 was left in)                          |
| no                | on another commit   | throws `The tag v0.6.0 is on commit <a>, not on <b>, the merge commit of pull request #1900` |
| yes               | on another commit   | throws the same error; the label stays                                                       |
| lookup throws     | not known           | the error passes through; nothing is written                                                 |

- **Fixtures and sweeps:** none beyond the options of `fakeGithub`.
- **GREEN approach:** ask `findRelease(tag)` before writing anything.
- **Commits:** `test: repeat a stopped release run without publishing twice` / `feat: repeat a stopped release run without publishing twice`
- [ ] RED, GREEN, BLUE

### Cycle 8: A release can be rehearsed

- **Behavior:** decision 7. `--rehearse <number>` shows what would be published for a merged pull request, whatever its label is.
- **Test file:** `scripts/release/publish-release-rehearsal.test.mjs`.
- **Implementer may touch:** `scripts/release/publish-release.mjs`; new `scripts/release/rehearse-release.mjs`.
- **Public signatures:** `runPublishRelease(['--rehearse', '1682'], deps)`.
- **RED cases:**
  1. `writeNotes` gets the notes. The log lines are, in order: `Rehearsal: nothing is published`; `v0.5.0 at <merge commit>, from pull request #1682`; `Notes: <bytes> of 120000 bytes, <n> entries left to the full list`; `Attached file: vernacular-0.5.0-changes.md, <bytes> bytes`; and one line for the state: `The release does not exist yet`, `The release is already published`, or `The tag exists without a release`.
  2. No writing call is made in any of the three states, nor when other pull requests are waiting.
  3. A tag on another commit throws the error of cycle 7, as a real run would.
  4. `--rehearse` without a value, with `abc`, or with `0` throws `Give the number of a merged release pull request after --rehearse`.
  5. Any other argument throws `Unknown argument: <argument>` and publishes nothing (a misspelled `--rehearse` must not publish).
- **Fixtures and sweeps:** none.
- **GREEN approach:** share the reading half with the real run (prepare, then check the tag), so that a rehearsal cannot drift from it.
- **Commits:** `test: rehearse a release without publishing it` / `feat: rehearse a release without publishing it`
- [ ] RED, GREEN, BLUE

### Cycle 9: The ports use gh and git

- **Behavior:** the real commands behind the two ports, and the script file as a whole.
- **Test files:** `scripts/release/release-github.test.mjs`, `scripts/release/release-git.test.mjs`, `scripts/release/publish-release-direct-run.test.mjs`.
- **Implementer may touch:** new `scripts/release/release-github.mjs`, new `scripts/release/release-git.mjs`, `scripts/release/publish-release.mjs` (`defaultPublishDeps` and the direct-invocation block), `scripts/release/command-output.mjs`.
- **Public signatures:**

```js
/** @param {{ runGh: (args: readonly string[]) => string, repository: string }} input @returns {ReleaseGithub} */
export function releaseGithub(input)
/** @param {{ cwd: string }} input @returns {ReleaseGit} */
export function releaseGit(input)
/** @param {{ cwd: string, env: Record<string, string | undefined>, print: (text: string) => void }} input
 *  @returns {PublishDeps} */
export function defaultPublishDeps(input)
```

- **The commands of `releaseGithub`** (the test pins the arguments; `<R>` is the repository, `<owner>` and `<name>` its halves):
  - Waiting: `gh api graphql -f query=<query> -f owner=<owner> -f name=<name> -f label=autorelease: pending`, with `pullRequests(states:MERGED,baseRefName:"main",labels:[$label],first:50,orderBy:{field:CREATED_AT,direction:ASC}){nodes{number title mergeCommit{oid}}}`.
  - One pull request: `gh api graphql ... -F number=1682`, with `pullRequest(number:$number){number title mergeCommit{oid}}`.
  - Release: `gh api graphql ... -f tag=v0.5.0 -f ref=refs/tags/v0.5.0^{commit}`, with `release(tagName:$tag){isDraft} object(expression:$ref){oid}`.
  - Publish: `gh release create v0.6.0 "<folder>/vernacular-0.6.0-changes.md#Full list of changes" --repo <R> --title v0.6.0 --notes-file <folder>/notes.md --target <merge commit>`.
  - Label: first `gh api --method POST repos/<R>/issues/1900/labels -f labels[]=autorelease: tagged`, then `gh api --method DELETE repos/<R>/issues/1900/labels/autorelease%3A%20pending`.
- **RED cases, `releaseGithub` with a fake `runGh`:**
  1. Each command above with canned answers, and the values it gives back.
  2. While `runGh` runs the publish command, both files exist with the right text; afterward the scratch folder is gone, also when `runGh` throws.
  3. A draft release counts as not published. A `null` release and `null` object give `{ published: false, tagCommit: undefined }`.
  4. A pull request that is not merged throws `Pull request #12 is not merged`. For a number that no pull request has, `gh` exits 1, and its error passes through.
  5. If the first label command throws, the second does not run.
- **RED cases, `releaseGit` with a real repository in a scratch folder:** a file at an older commit gives the older text; a missing file gives `undefined`; an unknown commit throws; a file of 2 MB comes back whole.
- **RED cases, direct run:** a scratch git repository with the release files, and a scratch folder at the front of `PATH` with an executable `gh` (a small Node script that records its arguments and prints canned JSON).
  1. No argument: exit 0; the calls come in the order waiting, release, publish, label, label.
  2. The publish command of the fake exits 1 with two lines on stderr: the script exits 1 and prints one `::error title=Release::` line that holds both, joined by `%0A`; no stack trace, and there is no label call.
  3. `--rehearse 1682`: exit 0, and only the `api graphql` calls.
  - `defaultPublishDeps` is also called in the test process with the same folders, because `green:proof` does not see lines that run in a child process.
- **Fixtures and sweeps:** none.
- **GREEN approach:** `execFileSync` with `maxBuffer: GIT_OUTPUT_LIMIT_BYTES`. For a missing file ask `git ls-tree --name-only <commit> -- <path>` first; do not read the reason out of an error text. `mkdtempSync` and `rmSync` in `finally` around the publish command. Pass `env` on to `gh` so that `GH_TOKEN` and `PATH` arrive. The direct-invocation block prints a caught error with `errorLine` from cycle 5.
- **Commits:** `test: publish a release through gh from the files of its merge commit` / `feat: publish a release through gh from the files of its merge commit`
- [ ] RED, GREEN, BLUE

### Cycle 10: The workflows publish with the script and preview on release pull requests

- **Behavior:** decisions 1, 6, and 7 in the workflows. This is the cycle that fixes the issue.
- **Test files:** `scripts/release/release-workflows.test.mjs`; new cases in `scripts/ci/select-tests.test.mjs`.
- **Implementer may touch:** `.github/workflows/release-please.yml`, `.github/workflows/ci.yml` (the `policy` job only), `package.json` (`scripts` only), `ci-coupling.json` (`pathConsumers` only).
- **Public signatures:** none. The test reads the files as text, because no YAML parser is a direct dependency and this is no reason to add one. It cuts a workflow into jobs at the lines with two spaces of indent.
- **RED cases:**
  1. `release-please.yml`: the `release-please` job has `needs: publish`, `if: github.event_name == 'push'`, and `skip-github-release: true`.
  2. Its `publish` job checks out with `fetch-depth: 0`, runs `node scripts/release/publish-release.mjs` on `push`, and runs it with `--rehearse "$PULL_REQUEST"` on `workflow_dispatch`. No `run:` line holds `inputs.`; the number arrives through `env`.
  3. The concurrency group of `publish` holds `github.event_name` and does not cancel a run in progress.
  4. The `policy` job of `ci.yml` runs `node scripts/release/preview-release-notes.mjs` under `if: startsWith(github.head_ref, 'release-please--')`.
  5. `package.json` has `"release:notes": "node scripts/release/preview-release-notes.mjs"`.
  6. In `select-tests.test.mjs`, with the real `ci-coupling.json`: a change to `.github/workflows/release-please.yml` alone selects `scripts/release/`, and so does a change to `release-please-config.json` alone. Without this, a pull request that changes only one of those files runs none of these tests.
- **Fixtures and sweeps:** grep `pathConsumers` in `scripts/` and `tests/` before the RED step. The existing case "selects nothing when only a document changed" must stay green.
- **GREEN approach:** the workflow becomes:

```yaml
name: Release Please

on:
  push:
    branches: [main]
  # Started by hand, this workflow only rehearses: it shows what it would publish and writes nothing.
  workflow_dispatch:
    inputs:
      pull-request:
        description: Number of a merged release pull request to rehearse
        required: true
        type: string

permissions:
  contents: write
  pull-requests: write

jobs:
  # GitHub refuses release text over 125,000 characters, and release-please cannot shorten its
  # notes, so our own script publishes (ADR-0305). It runs first: release-please opens no new
  # release pull request while a merged one still waits for its release.
  publish:
    name: Publish the merged release
    runs-on: ubuntu-24.04
    timeout-minutes: 10
    concurrency:
      group: publish-release-${{ github.event_name }}
      cancel-in-progress: false
    steps:
      - name: Checkout
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - name: Set up Node
        uses: actions/setup-node@v4
        with:
          node-version-file: '.nvmrc'
      - name: Publish the release of a merged release pull request
        if: github.event_name == 'push'
        env:
          GH_TOKEN: ${{ github.token }}
        run: node scripts/release/publish-release.mjs
      - name: Rehearse a release
        if: github.event_name == 'workflow_dispatch'
        env:
          GH_TOKEN: ${{ github.token }}
          PULL_REQUEST: ${{ inputs.pull-request }}
        run: node scripts/release/publish-release.mjs --rehearse "$PULL_REQUEST"

  release-please:
    needs: publish
    if: github.event_name == 'push'
    runs-on: ubuntu-24.04
    steps:
      - uses: googleapis/release-please-action@v4
        with:
          config-file: release-please-config.json
          manifest-file: .release-please-manifest.json
          skip-github-release: true
```

In the `policy` job the preview is the last step. It reads the merge of the pull request with `main`, so it sees a summary that is already on `main`. In `ci-coupling.json`, `pathConsumers` gains `".github/workflows/": ["scripts/release/"]` and `"release-please-config.json": ["scripts/release/"]`.

- **Commits:** `test: publish releases with the script and preview their notes in CI` / `fix: publish a release of any size when its pull request is merged`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

There are no screenshots and no browser journeys in this work.

### Check the workflow without a release

- [ ] **On this computer, before the pull request** (read only, sandbox off): `node scripts/release/publish-release.mjs --rehearse 1682`. Expect `v0.5.0 at 755fcefaa...`, about 89,800 bytes, 0 entries left to the full list, a file of about 343,000 bytes, and `The release is already published`. Then `--rehearse 1351` for 0.4.0.
- [ ] **On the pull request:** check that CI is green and the `policy` job skipped the preview step.
- [ ] **On `main`, right after the merge:** the push run logs `No merged release pull request is waiting`, and release-please updates its pull request as before. Then `gh workflow run release-please.yml -f pull-request=1682` rehearses on GitHub's runner. GitHub offers a workflow for a manual start only once its trigger is on the default branch, so this cannot come earlier.
- [ ] **Optional, writes to GitHub, ask the owner first:** the length and the upload against the real service. Save the rehearsed notes and full list, run `gh release create release-notes-rehearsal <file> --draft --notes-file <notes>`, look at the page, and delete the draft with `gh release delete release-notes-rehearsal --yes`. A draft makes no tag and is not immutable. Never use a version as its tag, and never publish it.
- [ ] **At the next release:** the preview in the `policy` job of the release pull request is the last check before the merge.

### Documents (one `docs:` commit, after a `humanizer` pass)

- [ ] `CONTRIBUTING.md`, the release paragraph of "Hooks and release engineering": who publishes; where the summary goes (`docs/release-notes/<version>.md`, full links only, because a release page does not resolve relative ones); and the order: merge the summary, wait for the release pull request to update, start its CI with an empty commit, read the preview, merge.
- [ ] `.claude/skills/vernacular-run-and-operate/SKILL.md`, "Release operation": points 1 and 3, a new point for the summary file, the preview, and the rehearsal, and the repair of a stopped run (repeat it; the label finds the release again). If the sandbox refuses the write, hand the text to the owner.
- [ ] `.claude/skills/vernacular-config-and-flags/SKILL.md`: the row for release knobs and the last line of the section on `release-please-config.json`.
- [ ] `.claude/skills/vernacular-docs-and-writing/SKILL.md`: the line on generated release notes.
- [ ] Add the new scripts to `sourceFiles` of ADR-0305 (a draft lists only files that exist).

## Defaults taken

1. **Own publish step** instead of hidden changelog sections. It costs a folder of small scripts and works at any size.
2. **Full list as an attached file.** It is downloaded, not read in the browser, because GitHub no longer displays `CHANGELOG.md`.
3. **120,000 bytes** instead of 125,000 characters, to leave room for a correction after publishing.
4. **The longest list is cut first**, so a short list of bug fixes survives a long list of features.
5. **A missing summary warns and does not block.** Patch releases often need none. The 0.4.0 and 0.5.0 summaries are not copied into the new folder.
6. **The preview runs in the `policy` job**, so a release pull request whose notes cannot be built does not pass `ci-complete`.
7. **No comment on the release pull request** after publishing.

## Left out

- `CHANGELOG.md` (1.3 MB) is no longer displayed on GitHub, and the README sends readers to it. Moving old versions to an archive would fix that. It needs its own issue.
- Starting CI on the release pull request still takes an empty commit from a person.
- `googleapis/release-please-action` stays on the moving tag `v4`; version 5 exists.
