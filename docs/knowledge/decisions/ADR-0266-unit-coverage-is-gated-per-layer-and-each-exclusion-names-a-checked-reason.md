---
slug: decisions/ADR-0266-unit-coverage-is-gated-per-layer-and-each-exclusion-names-a-checked-reason
title: 'ADR-0266: Unit coverage is gated per layer, and each exclusion names a checked reason'
type: decision
tags: [tooling, ci, testing, coverage, vitest, policy, layers]
related:
  [
    decisions/ADR-0225-green-commits-are-proven-by-their-red-tests,
    decisions/ADR-0185-lint-warnings-fail-and-exceptions-are-recorded,
    decisions/ADR-0111-story-coverage-guardrail-and-backfill-policy,
    decisions/ADR-0100-vitest-3-vite-6-test-stack,
  ]
sourceFiles:
  [
    coverage-policy.json,
    scripts/coverage/coverage-policy.mjs,
    scripts/coverage/coverage-run-args.mjs,
    scripts/coverage/coverage-gate.mjs,
    scripts/coverage/layer-totals.mjs,
    scripts/coverage/floor-findings.mjs,
    scripts/coverage/exclusion-findings.mjs,
    scripts/coverage/repository-facts.mjs,
    scripts/coverage/gate-report.mjs,
    scripts/coverage/gate-process.mjs,
    scripts/ci/select-tests.mjs,
    scripts/ci/decide.mjs,
    vite.config.ts,
    .github/workflows/ci.yml,
    package.json,
  ]
status: current
updated: 2026-12-14
---

# ADR-0266: Unit coverage is gated per layer, and each exclusion names a checked reason

## Status

Accepted. It sits beside [[ADR-0225-green-commits-are-proven-by-their-red-tests]], which proves the
lines a single commit adds, and it copies the "a list with reasons that fails when stale" pattern
of [[ADR-0185-lint-warnings-fail-and-exceptions-are-recorded]] and
[[ADR-0111-story-coverage-guardrail-and-backfill-policy]]. Issue #1361 asked for it.

## Context

Nothing in CI measured unit coverage. `vite.config.ts` set up the v8 provider and a report, but no
threshold, and no CI step ran the report. Coverage could fall across a series of pull requests
and nobody would see it.

The `coverage.exclude` list in `vite.config.ts` held 28 named files, plus the test and story globs.
A review found that 23 of them no longer earned their place: each had a unit test, or measured at 77
to 100 percent anyway, or was a pure function that a comment called "glue". Five stayed, and two new
entries joined them, for seven in all. A unit test later covered
`bridge/react/live-scene-view.tsx`, so six remain in `coverage-policy.json`. Eight other files said
"coverage-excluded" in a comment but were not on the list (issue #590). So the list had drifted both
ways, and a file on it was also exempt from the GREEN proof, because a file with no coverage record
has no lines to prove.

About 5,400 of the 26,100 measured lines were test helpers (`*-test-support.ts`, `*-test-kit.ts`,
fixtures, story support). They raised the percentages without saying anything about product code.

The CI `check` job picks its unit tests with `scripts/ci/select-tests.mjs`: a pull request runs
the tests of the changed layers and every layer above them, or all of them, or none. A global
coverage number cannot be computed from such a run. Vitest's built-in `thresholds` cannot skip the
layers that were not selected (their files are reported at partial coverage and would fail), and
it cannot check why a file is excluded.

## Decision

### One policy file, data only

`coverage-policy.json` at the repository root holds three things: the floors, the test helper
patterns, and the exclusions. It has no logic. `scripts/coverage/coverage-policy.mjs` validates it
(a malformed policy yields a list of problems and never throws), and `vite.config.ts` reads the
same file to build `coverage.exclude`. `coverage-policy.json` is in the `runAll` list of
`ci-coupling.json`, so a change to it runs every unit test. Only `scripts/ci/select-tests.mjs`
reads that list. `scripts/ci/decide.mjs` does not read `ci-coupling.json`, so the end-to-end,
Lighthouse, and Storybook jobs still follow their own rules and a policy change alone does not
start them.

### Floors per layer and metric

Each of the seven layers (`core/`, `storage/`, `session/`, `engine/`, `bridge/`, `editor/`,
`app/`) has a floor for each of four metrics: lines, statements, functions, and branches. A floor
is a whole percentage point, at or below the measured value. The gate fails when a layer is below
a floor, when a gated layer has no floor, and when a gated layer was not measured at all. There
is no global number: nothing prints or gates one, because it would be a weighted sum of the layer
numbers and a selected run cannot compute it. The job summary lists only the gated layers, and a
layer that was not measured gets a finding rather than a table row.

Floors only rise. `pnpm coverage:gate --summary <file> --all --write-floors` writes the measured
values, truncated to whole points, over any floor they beat and never lowers one. It also prints
each metric that sits at least one point above its floor. Raising a floor is allowed in any pull
request. Lowering one is a visible diff in `coverage-policy.json`, and review has to accept it;
the commit body gives the reason.

The shipped floors were set one step lower than that rule. Each is the runner's value truncated to a
whole point, minus one, so the gate holds on the runner and still catches a real drop. The
`--write-floors` command leaves out the "minus one". The first time someone runs it on the current
numbers, every floor rises by about a point, and the margin is gone. `CONTRIBUTING.md` describes the
same margin and what the first `--write-floors` run does to it.

The floors come from a measurement on the CI runner, not from a laptop. The runner is the machine
that has to meet them. A run in which any test fails writes no coverage report, so a loaded laptop
whose tests time out gives no numbers at all.

The storage floors show why a floor needs a fresh measurement after the policy changes. The storage
line floor started at 83, taken from a scoping run of 84.54 percent over 110 files. The first CI run
measured storage at 82.50 percent over 107 files, and the line floor dropped to 81. The runner did
not cause that gap. Three shared contract suites (`storage/fs/directory-contract.ts`,
`storage/project-index/project-index-contract.ts`, and `storage/settings/settings-port-contract.ts`)
moved under the `**/*-contract.ts` helper pattern in the same change that derived the exclusions,
and nobody measured again. Those files were fully covered. Taking 278 covered lines out of both
sides moves storage from 84.5 to 82.5 percent (2013 of 2381 lines against 1735 of 2103). The commit
body that lowered the floors blamed the runner, but the reclassification caused the drop.

Storage has the lowest floors. The IndexedDB and File System Access code in `storage/` runs only in
the `storage-browser` project, which the unit report does not include. The floors state what the
unit run actually reaches. Issue #1377 tracks counting the browser tests.

### Which layers a run gates

The gate runs inside the existing unit steps of the `check` job, so there is one test run and no
second one. The steps run `pnpm test:coverage`, a thin wrapper (`coverage-run-args.mjs`) that adds
the coverage arguments to the `unit` project, and then `pnpm coverage:gate`.

- On a pull request whose mode is `some`, the gate takes `--layers` with the selected paths and
  gates only those layers. This is sound per layer: the selection is the changed layer and every
  layer above it, and the boundary rules forbid a lower layer's tests from importing a higher
  layer, so every in-layer test that can reach a selected layer's files has run. Tests outside
  the layer folders (`scripts/pack/`) that import a layer are selected through `layerConsumers`
  in `ci-coupling.json`.
- A change under `e2e/` or to `index.html` selects `scripts/coverage/` through `pathConsumers`
  in `ci-coupling.json`, so the policy checks run. Those paths name the proof specs and the page
  entry that the exclusion checks read. Without the rule, a renamed spec or a moved script tag
  would pass the pull request and fail `main`. No layer is gated in that run, because the gate
  drops `tests/`, `scripts/`, and `.storybook/` entries from `--layers` and reports "No layer
  gated" when nothing is left.
- On a pull request whose mode is `all`, and on every push to `main`, the gate takes `--all`.
- On a pull request whose mode is `none`, no unit test runs and nothing is gated.

The summary file is uploaded as an artifact. The gate also writes a table of each measured, gated
layer to the job summary. Bad input exits 2 and writes nothing: an unknown option, a stray word on
the command line, or a layer name that does not exist. A summary or policy file that the gate cannot
read also exits 2, but only when the run gates a layer; a run that gates no layer does not read
either file. Findings exit 1.

### Exclusions name a kind and a checked reason

Every entry in `exclusions` has a `file` (one file, no glob), a `kind`, and a `reason` that is a
sentence. The kind decides what else is required and which check can fail:

| Kind             | Extra field | A stale entry fails when                                                                                                                                                  |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build-entry`    |             | the file is neither a `rollupOptions.input` value nor a script of `index.html`                                                                                            |
| `test-setup`     |             | the file is not in `test.setupFiles`                                                                                                                                      |
| `e2e-only`       | `proof`     | the proof spec does not exist, a co-located unit test exists, or the file's measured line coverage reaches its layer's line floor (files in a layer only)                 |
| `awaiting-tests` | `issue`     | a co-located unit test exists, or the measured line coverage reaches the layer's line floor; the issue number must be a positive integer, and it tracks the missing tests |

Two of the three `e2e-only` entries, `src/e2e-storage-hook.ts` and
`src/e2e-storage-recovery-copies.ts`, live in `src/`, which is not a layer. They have no layer
floor, so the "reaches the floor" and "no coverage record" checks skip them. Only the proof-spec
and no-co-located-test checks apply.

Every entry also fails when the file does not exist, when the same file is listed twice, or when a
gated layer has no coverage record for an `e2e-only` or `awaiting-tests` file. A source comment that
matches `coverage-excluded` and names a file with no entry fails as well, which is the reverse drift
that issue #590 reported. That scan skips test, spec, and story files and `src/setupTests.ts`,
because their comments may quote the phrase. These checks run on every gate run that gates a layer.
The static ones also run as a unit test (`scripts/coverage/policy-holds.test.mjs`) against the real
policy, so a bad policy fails in the ordinary unit run.

### Test helper patterns do not count as product code

`testHelperPatterns` lists globs for files that exist to support tests (`*-test-support.ts`,
`*-test-kit.ts`, fixtures, `testing/` folders, story support). They are left out of the layer
sums. The gate checks the claim: if a product file (not a test, a story, or another helper)
imports a file a pattern matches, that is a finding, because the file is then product code.

### Local and CI runs differ on purpose

The local `vite.config.ts` excludes the test globs, the helper patterns, and every file on the
exclusion list. A local report and `pnpm green:proof` keep their old meaning: an excluded file has
no record, so it has no lines to prove.

The CI run, through `coverage-run-args.mjs`, passes only the test, story, and helper globs as
`--coverage.exclude`. A command-line `coverage.exclude` replaces the config list, so the listed
files are measured. The gate then drops them from the layer sums itself. It has to measure them
to check an `e2e-only` or `awaiting-tests` entry: the entry is stale once the file reaches its
layer's line floor on unit tests alone.

### Relation to the GREEN proof

The GREEN proof (ADR-0225) asks whether the RED tests of one commit run the lines that commit
adds. This gate asks whether each layer's whole-suite coverage stays above a floor. They do not
replace each other. A commit can pass the proof and still drag a layer down through the lines it
leaves alone, and a layer can sit above its floor while a new commit adds lines no test runs.
They share one fact: a file on the exclusion list is exempt from the proof, so an exclusion that
is stale also lets lines escape the proof. Checking the exclusions closes that gap.

## Consequences

- A pull request that lowers a layer's coverage below its floor fails `ci-complete`, and the job
  summary shows the numbers.
- Adding a file to the exclusion list takes a kind, a sentence, and a proof or an issue, and the
  gate fails later if the reason stops being true. Removing 23 stale entries cost the editor
  layer about half a point of line coverage, and the floors state the new numbers.
- Coverage instrumentation adds time to the unit step of `check`, and it can push a
  load-sensitive test past its timeout. On a full run the unit step took 837 seconds on this
  branch (run 49270941765) against 659 seconds on the latest `main` push before it (run
  49251327720), and `Check` took 16 minutes 21 seconds against 13 minutes 16 seconds. That is
  about three minutes on every full run. Sharding the unit run, or measuring coverage only on
  `main`, would cut it; neither is decided. The floors were set from the same runner, so a slow
  or failing run shows up there first.
- Two follow-ups stay open:
  - Issue #812: there is no merge queue. The `main` ruleset requires a pull request and the
    `ci-complete` check, and no `merge_group` run exists. A pull request in mode `none` runs no
    unit test before the merge, a `some` pull request runs a subset, and the full suite runs
    only on the push to `main` after the merge. Comments claiming a merge queue backstops
    this were wrong, and the one in `scripts/ci/decide.mjs` has been corrected. So a coverage drop
    that only the full run can see surfaces after the merge, not before it.
  - Issue #1376: `scripts/` is not in the coverage `include` list, so the scripts folder is not
    measured or gated.
- Issue #1374 tracks the one `awaiting-tests` entry, `editor/plan/use-opening-editing.ts`. Its
  tests, when they land, make the entry stale, and the gate fails until the entry is removed.
- The `storage-browser` project is not in the unit report. Merging its browser coverage into the
  gate would let the storage floors rise (#1377).
