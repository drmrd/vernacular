# Contributing to Vernacular

Thanks for your interest in contributing. Vernacular is an open-source
floor planner aimed at power users, with a heavy lean toward homes that
mainstream floor planners do not represent well. The project is in
early alpha: the 2D editor and 3D preview are usable, but data formats
and APIs may change without backwards compatibility before 1.0. Issues,
design feedback, contributor packs (assets, registries), and code
contributions are all welcome.

## Before you start

- Read [`README.md`](README.md) for the quick orientation.
- Read [`ARCHITECTURE.md`](ARCHITECTURE.md) for the layer overview.
- The authoritative design lives at
  [`docs/specs/2026-06-01-vernacular-design.md`](docs/specs/2026-06-01-vernacular-design.md).
  Skim the table of contents at least.
- The current work and what is coming next are tracked on the
  [milestones](https://github.com/drmrd/vernacular/milestones) and on each issue's state; the
  strategy and track model are in
  [`docs/delivery-strategy.md`](docs/delivery-strategy.md).
- All contributors are expected to follow the
  [Code of Conduct](CODE_OF_CONDUCT.md).
- Security concerns go through the disclosure path in
  [`SECURITY.md`](SECURITY.md), not public issues.

## Development setup

Prerequisites:

- Node.js 22.18 or newer (the `engines` field in
  [`package.json`](package.json) has the exact minimum; [`.nvmrc`](.nvmrc)
  tracks the major version).
- pnpm 10.33 or newer (see the `packageManager` field in
  [`package.json`](package.json)). If you have corepack enabled (it
  ships with Node 16+), running any `pnpm` command in this repository
  will activate the correct version automatically.

Clone the repository, install dependencies, and verify the local check
chain:

```sh
git clone git@github.com:drmrd/vernacular.git
cd vernacular
pnpm install
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Run the dev server with `pnpm dev`. There are tests at several tiers:
Vitest unit tests sit next to the source they exercise and run with
`pnpm test`, Playwright end-to-end tests live under `e2e/tests/`, and
visual-regression baselines are committed to the repository. The
end-to-end and visual tiers have their own sections below.

### Loading an extra pack during development

To see a format 2 pack in the library before it is published, put its folder under
`public/packs` and name it when you start the app. Either open
`http://localhost:5173/?packs=<folder>` or set `VITE_EXTRA_PACKS=<folder>` in your environment.
Both take a comma-separated list. When the address carries a `packs` parameter, it replaces
`VITE_EXTRA_PACKS` for that page, so `?packs=` with no value turns the list off.

The extra packs appear after the starter packs. If a pack cannot load, because its manifest is
missing, is not valid JSON, or fails validation, the browser console shows one warning for each
broken pack, naming the folder and the first problem. Under the development server, a folder name that does not
exist shows "manifest.json was not found (the server returned an HTML page; check the folder
name under public/packs)". A production build ignores both settings.

Do not commit the pack folder. Only the starter packs belong in the repository.

## How to file an issue

- Search [open issues](https://github.com/drmrd/vernacular/issues) first
  to avoid duplicates.
- Provide enough context to reproduce: operating system, browser,
  Node and pnpm versions, and what you ran. Screenshots help.
- For ideas and feature proposals, label your issue as a discussion
  and describe the problem before the proposed solution.

## How to propose a change

1. Fork the repository (or, if you have write access, create a feature
   branch directly).
2. Name the branch descriptively. The convention used so far is
   `feat/<scope>-<short-description>` or `fix/<scope>-<short-description>`
   for code changes, and `docs/<short-description>` for documentation.
3. Write your change. See "Conventions" below.
4. Open a pull request against `main`. Fill in the PR description with
   a clear summary and a test plan.
5. Wait for CI to go green and for review. On a pull request from a
   fork, the repository policy check reports your commit author as a
   warning, not a failure, so it does not hold up the required checks.

Small, focused PRs are easier to review and merge. If your work is
large, open an issue first to discuss scope and possibly split into
multiple PRs.

## Conventions

Current state:

- **Dependency cooldown.** This repository enforces a 30-day minimum
  release age on every direct and transitive dependency (configured in
  [`.npmrc`](.npmrc) as `minimum-release-age=43200`). If you add or
  bump a dependency to a version that was published within the last 30
  days, `pnpm install` will refuse the install. Pin to an older
  patch/minor or wait the cooldown out. This is a supply-chain safety
  measure: malicious package releases are usually caught and yanked
  within days, so the cooldown filters out the highest-risk window.
- **Exact version pins.** Every dependency is pinned to an exact
  version, never a range (`.npmrc` sets `save-exact=true`), so direct
  dependencies never float to a newer release on a later install.
  Transitive dependencies are pinned by the committed `pnpm-lock.yaml`,
  and CI installs with `--frozen-lockfile`, so the whole tree is
  reproducible and nothing upgrades automatically. Use `pnpm update`
  explicitly (and intentionally) to move a version.
- **Commit messages** follow
  [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
  The allowed types are `feat`, `fix`, `refactor`, `docs`, `chore`,
  `test`, `style`, `perf`, `build`, and `ci`. Mechanical enforcement
  via `commitlint`.
- **Code style** is enforced by ESLint and Prettier. Run
  `pnpm lint` and `pnpm format:check` before pushing; `pnpm format`
  fixes most issues automatically. The Clean Code rule set (function
  length, parameter count, cyclomatic complexity, nesting depth,
  layer boundaries, naming convention, unused imports) lands as
  errors per `eslint.config.js`. Test files relax
  `no-magic-numbers` and lift the function-length cap so literal
  expectations remain natural.
- **Duplicate detection.** Run `pnpm dup` for a jscpd duplicate
  report. The configured threshold is informational (no CI fail);
  use the report to spot refactor opportunities.
- **Tests** follow a behavior-first style: assert what the user
  experiences, not implementation details. Red-green-blue TDD is the
  project-wide discipline for application code.

## Pull request checklist

Before requesting review, make sure:

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`
      passes locally.
- [ ] `pnpm e2e --project=chromium` passes locally (or note that baselines need a CI refresh in your PR description).
- [ ] The PR description explains what changes and why, and includes a
      test plan.
- [ ] New user-visible strings go through `i18n.t()` once
      internationalization lands; until then plain strings are the
      norm.
- [ ] You have read and accept the project's license terms (Apache-2.0;
      see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE)).
- [ ] If your change touches `core/`, run `pnpm mutate:check` locally to confirm the Stryker scaffold still configures cleanly (a full `pnpm mutate` run is not required; the weekly CI workflow owns that).

## Reviewing pull requests

Maintainers and other contributors are welcome to review. When you
review:

- Read the diff before reading the description so you form your own
  understanding.
- Be specific. Point at lines, propose alternatives, ask questions.
- Distinguish blocking comments from suggestions. Use the GitHub
  "Request changes" review type sparingly, and only for issues that
  must be addressed before merging.

## Asset and registry contributions

Asset packs (3D models, textures, color palettes) and registry packs
(element types, eras, trim profiles) ship through a separate workflow
that will be documented alongside the publishing CLI. Until then,
propose contributions of this kind as issues with samples.

### Works in the public domain by age

This section is guidance for people who contribute files to the
project's own packs. It is not legal advice.

A work can be in the public domain because its copyright term has
ended. The rules differ by country and by kind of work, so this
project sets no single year. Before you rely on it, find the source
institution's own statement about the work's status and keep the link
to it.

If you make a new file from such a work (a model, a texture, a
redrawn symbol), that file is a first-party file:

- Give it the license `CC-BY-4.0`, which ADR-0229 gives first-party
  assets. The license covers what you added, to the extent copyright
  applies to it. It does not claim the source work.
- Put the link to the source work in the asset's `sourceUrl`. The pack
  tool accepts the field as optional, but this policy requires it for
  these files.
- Add a line to the pack's `NOTICE` file that names the source and its
  status, for example: `Chair model derived from a 1902 catalog plate
held by Example Library (https://example.org/plate-41), which the
library lists as public domain.`
- Credit the source in the asset's `attribution`.

If you redistribute a file unchanged (the same bytes), give it
`CC0-1.0` only when the source institution states CC0 for that file,
and put the link to that statement in `sourceUrl`. A statement such as
"no known copyright restrictions" or a public domain mark is not a CC0
statement. In that case, do not redistribute the file unchanged. Make
a derived file under the rule above, or ask in an issue.

If the status is unclear, treat it as not public domain. Do not add
the file to a pack. Open an issue with the source link and what you
found, and wait for an answer.

## Hooks and release engineering

Husky installs three git hooks at `pnpm install` time via the `prepare` script:

- `pre-commit`: runs `lint-staged` on staged files (ESLint plus Prettier).
- `commit-msg`: runs `commitlint` over your commit message. Conventional Commits are enforced; non-conforming messages are rejected.
- `pre-push`: runs the full local check chain (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`).

If you need to bypass a hook in a clean-up situation, use `git commit --no-verify`. This is allowed but discouraged; CI will catch most issues that the hook would have.

`release-please` watches `main` and keeps a release PR up to date as Conventional Commits accumulate. The PR raises the version in `package.json` and `.release-please-manifest.json` and adds a section to `CHANGELOG.md`. After it is merged, `scripts/release/publish-release.mjs` creates the tag and the GitHub release. The release notes list the breaking changes, features, bug fixes, and performance changes; the full list of changes is a file attached to the release. [ADR-0305](docs/knowledge/decisions/ADR-0305-a-release-publishes-short-notes-with-the-full-list-attached.md) has the reasons.

The notes can open with a summary written by hand. It goes in `docs/release-notes/<version>.md`, for example `docs/release-notes/0.6.0.md`. Use full `https://` links there, because a release page does not resolve relative ones. A release without a summary still publishes, and CI shows a warning on the release PR.

To make a release:

1. Merge the summary to `main` in its own PR. Do not write it on the release branch, which `release-please` rewrites on each push to `main`.
2. Wait for `release-please` to update the release PR.
3. Push an empty commit to the release branch to start its CI. The updates that `release-please` pushes do not start it.
4. Read the preview of the notes in the summary of the "Repository policy" CI job. `pnpm release:notes` prints the same preview when you have the release branch checked out.
5. Merge the release PR. The "Release Please" workflow then publishes the release.

If the publish job stops with an error, fix the cause and run the job again. It finds the merged PR by its `autorelease: pending` label and does not publish a release twice.

## Storybook

The component visual documentation surface runs on [Storybook](https://storybook.js.org/) with the `@storybook/react-vite` framework. Start the dev server with `pnpm storybook` (default port `6006`) and build a static deployable copy with `pnpm build-storybook` (output in `storybook-static/`, gitignored).

Each new presentational component should ship with at least one story (`*.stories.tsx` next to the component) covering the default state. Stories double as visual baselines for the visual-regression suite.

## End-to-end testing

Cross-browser E2E tests use [Playwright](https://playwright.dev/) configured for Chromium, Firefox, and WebKit. Tests live under `e2e/tests/`.

Common commands:

- `pnpm e2e` runs every Playwright test against every configured browser project.
- `pnpm e2e --project=chromium` scopes a run to Chromium (the CI default for PRs).
- `pnpm e2e:ui` opens Playwright's interactive UI runner for local debugging.

Accessibility coverage uses `@axe-core/playwright`: each navigation in an E2E test should pair with an axe scan (see `e2e/tests/accessibility.spec.ts` for the pattern). Treat any new violation as a build break: fix the underlying source, do not weaken the assertion.

### Visual regression baselines

`toHaveScreenshot` baselines are committed under `e2e/tests/visual-regression.spec.ts-snapshots/`. Playwright defaults to per-platform baselines (`*-darwin.png`, `*-linux.png`, `*-win32.png`) so each contributor's OS gets its own committed baseline. The macOS baseline is checked in; CI generates and commits the Linux baseline on its first run via a manually-dispatched workflow (or a follow-up PR).

To regenerate a baseline locally after an intentional UI change:

```sh
pnpm e2e --update-snapshots=missing --project=chromium
```

Review the regenerated PNG before committing.

### In CI

CI runs each Playwright test up to three times (`retries: 2`) and uses one worker. Every end-to-end job (`e2e`, `scene-visual`, `storybook-build`, and `live-view-visual`) uploads its report as an artifact for 7 days, whether the job passed or failed. The artifact name ends in `-attempt-<n>`, the run attempt: the attempt number tells which attempt a report came from, so the report of a failed first attempt and the report of a re-run stay apart.

A test that fails and then passes on a retry leaves the job green. The job writes a warning to its job summary and an annotation on the test file, so the retry is easy to find. Open the report artifact to see the screenshot and the error of the failed attempt. The report has no trace of that first attempt, because a trace is recorded only for the retry. If your change touches the plan canvas or the journeys, read the retry-check line in the job summary before you merge. [ADR-0239](docs/knowledge/decisions/ADR-0239-end-to-end-reports-are-kept-and-retry-passes-warn.md) gives the reasons, and issue #1116 tracks the switch to failing the job on a retry pass.

## Performance budgets

[Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) measures Vernacular's production bundle against category-level budgets:

- Accessibility is a hard gate (minimum score 0.9). Lighthouse and `@axe-core/playwright` should agree; if they disagree, treat both reports as data and fix the source.
- Performance, best-practices, and SEO are warn-only at this stage. Tighten them as real user surfaces arrive.

Local commands:

- `pnpm build` (Lighthouse measures the production preview, so a build is a prerequisite).
- `pnpm lhci` runs three Lighthouse passes against the preview, prints assertions, and exits non-zero on any error-level violation.

CI runs Lighthouse on pushes to `main` and on tag pushes; the per-PR loop intentionally skips it to keep iteration fast.

## Unit test coverage

CI gates unit coverage per layer. Each of the seven layers (`core/`, `storage/`, `session/`, `engine/`, `bridge/`, `editor/`, `app/`) has a floor for lines, statements, functions, and branches in `coverage-policy.json`. A pull request that drops a layer below a floor fails the `check` job. On a pull request, the gate covers the layers whose unit tests ran; on a push to `main` it covers all of them. [ADR-0266](docs/knowledge/decisions/ADR-0266-unit-coverage-is-gated-per-layer-and-each-exclusion-names-a-checked-reason.md) gives the reasons.

To run the same check locally:

```sh
pnpm test:coverage
pnpm coverage:gate --summary coverage/coverage-summary.json --all
```

`pnpm test:coverage` runs the unit project with the report the gate reads. The second command prints each layer that is below a floor, and each exclusion that no longer holds.

### Excluding a file

Prefer a test over an exclusion. If a file cannot run under the unit tests, add an entry to `exclusions` in `coverage-policy.json` with the file, a kind, and a reason in one sentence:

- `build-entry`: a page or worker entry that the build loads. The gate checks that the build config or `index.html` names it.
- `test-setup`: a file in `test.setupFiles`. The gate checks that it is listed there.
- `e2e-only`: code that only the end-to-end suite can run, such as the live canvas. Add `proof`, the path of the Playwright spec that runs it. The gate checks that the spec exists, that the file has no unit test beside it, and that its measured coverage stays below its layer's line floor. The two `src/` entries skip that last check, because `src/` is not a layer and has no floor.
- `awaiting-tests`: code whose unit tests are not written yet. Add `issue`, the number of the issue that tracks them. The gate runs the same checks as for `e2e-only`.

An entry names one file, not a glob. When the reason stops being true, for example because someone wrote the missing tests, the gate fails until the entry is removed. A source comment that calls a file "coverage-excluded" must have an entry too. Files that only support tests (`*-test-support.ts`, `*-test-kit.ts`, fixtures, `testing/` folders) match `testHelperPatterns` instead and need no entry, as long as no product file imports them.

### Raising a floor

Floors only rise. When the gate shows a layer a point or more above its floor, run it with `--write-floors` on a summary from the CI runner:

```sh
pnpm coverage:gate --summary coverage/coverage-summary.json --all --write-floors
```

It rewrites `coverage-policy.json` with the measured values, cut to whole points, and never lowers one. The floors in the file today are each the runner's value cut to a whole point, minus one, so a normal run passes with a small margin. `--write-floors` does not subtract that point, so the first run on current numbers lifts every floor by about one and uses up the margin. Commit the change; any pull request may raise a floor. Lowering a floor by hand needs a reason in the commit body, and review has to accept it. Take new floors from the CI run, not from a laptop: a busy machine can time out tests, and a run in which any test fails writes no coverage report.

## Mutation testing

[Stryker](https://stryker-mutator.io/) runs weekly against `core/` and measures test quality. A mutation that survives means the tests do not catch the breakage Stryker introduced; treat surviving mutants as a backlog of missing tests rather than as a complaint about Stryker.

Local commands:

- `pnpm mutate:check` checks the Stryker config and runs the initial test run without mutating anything.
- `pnpm mutate` runs the mutation suite. With no incremental file it tests all of `core/`. The seed run in November 2026 took about 14 hours on a recent laptop, well above the earlier estimate of 270 minutes.

CI runs Stryker on a weekly schedule (`.github/workflows/mutation.yml`) and on manual dispatch. A run from scratch does not fit in the job's 360-minute limit, so the job runs in incremental mode. It reads `stryker-incremental.json` from the `stryker-incremental` branch, tests only the mutants whose source or tests changed since the last run, and pushes the updated file back as a new commit on that branch. A repository ruleset blocks deleting or force-pushing the branch. If the file is lost, seed it again on a local machine with the steps in "Seed the Stryker incremental file" in `docs/plans/2026-11-20-green-commit-proof.md`.

### Upgrading Stryker

A new Stryker version can change the mutants it generates, and Stryker cannot reuse a stored result for a mutant that changed. An upgrade can therefore turn the next weekly run into a run from scratch, which the job cannot finish. To upgrade:

1. Keep the three `@stryker-mutator/*` packages on one exact version, and upgrade them in a pull request of their own.
2. Read the release notes for changes to mutators and to incremental mode.
3. Before you merge, copy the current file into place and start a run:

   ```sh
   mkdir -p reports
   git fetch origin stryker-incremental
   git show FETCH_HEAD:stryker-incremental.json > reports/stryker-incremental.json
   pnpm mutate
   ```

   After the initial test run, Stryker logs `N of M mutant result(s) are reused`. Stop the run with Ctrl-C once that line appears. `pnpm mutate:check` does not print it, because it stops before Stryker compares the results.

4. If nearly all results are reused, merge. If not, reseed on a local machine right after the merge and push the new file as a normal commit on top of `origin/stryker-incremental`.

## Working with Claude Code

This repository ships project-local subagents (`.claude/agents/`) and slash commands (`.claude/commands/`) that automate the red-green-blue TDD workflow. If you are contributing through Claude Code, the typical cycle is:

1. Stage and read the relevant ADRs and any open spec for context.
2. `/test-first "<behavior in plain English>"` writes a single failing test.
3. `/implement` writes the minimal implementation to make the test pass.
4. `/clean-code-review` audits the diff.
5. `/refactor` applies the audit findings (or creates an empty BLUE marker commit when nothing actionable came out).
6. Repeat for each behavior in the feature.
7. `/review` performs the pre-merge audit on the entire branch.

If you are contributing without Claude Code, the same discipline applies: write the failing test first, commit it; write the minimal implementation, commit it; apply Clean Code improvements while keeping tests green, commit them. See `CLAUDE.md` and `.claude/rules.md` for the rubric.

## License

Vernacular is licensed under Apache-2.0. By contributing to this
project, you agree that your contributions will be licensed under
the same terms. Asset packs may declare their own SPDX licenses;
see the project specification for details. Every contribution keeps
the project's commitment to stay free (ADR-0230).
