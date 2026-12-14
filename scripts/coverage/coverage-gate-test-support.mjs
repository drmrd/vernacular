// Shared fixtures for the coverage gate tests: a fake repository, a json-summary builder, and a
// runner that hands the gate its injected dependencies.
import { vi } from 'vitest'
import { runCoverageGate } from './coverage-gate.mjs'

export const ROOT = '/repo'
export const POLICY_PATH = 'coverage-policy.json'
export const SUMMARY_PATH = 'coverage/coverage-summary.json'
export const ALL_LAYERS = ['core', 'storage', 'session', 'engine', 'bridge', 'editor', 'app']
export const METRICS = ['lines', 'statements', 'functions', 'branches']
const UNIT_TEST_FORM = /\.(?:test\.tsx?|browser\.test\.ts)$/

export const LIVE_VIEW_EXCLUSION = {
  file: 'bridge/live-view.tsx',
  kind: 'e2e-only',
  reason: 'Only the browser suite runs it.',
  proof: 'e2e/tests/live-view.spec.ts',
}

/** One json-summary file entry: every metric covers `covered` of `total`. */
export function fileEntry(covered, total = 100) {
  return Object.fromEntries(
    METRICS.map((metric) => [metric, { total, covered, skipped: 0, pct: (covered * 100) / total }]),
  )
}

/** A json-summary: one file per layer at `/repo/<layer>/index.ts`, keyed by absolute path, plus extras. */
export function summaryOf(percentByLayer, extraFiles = {}) {
  const files = Object.fromEntries(
    Object.entries(percentByLayer).map(([layer, covered]) => [
      `${ROOT}/${layer}/index.ts`,
      fileEntry(covered),
    ]),
  )
  return { total: fileEntry(0), ...files, ...extraFiles }
}

export function floorsOf(floorByLayer) {
  return Object.fromEntries(
    Object.entries(floorByLayer).map(([layer, floor]) => [
      layer,
      Object.fromEntries(METRICS.map((metric) => [metric, floor])),
    ]),
  )
}

export function uniformly(value) {
  return Object.fromEntries(ALL_LAYERS.map((layer) => [layer, value]))
}

export function policyOf(floorByLayer, exclusions = []) {
  return { floors: floorsOf(floorByLayer), testHelperPatterns: ['**/testing/**'], exclusions }
}

/**
 * Runs the gate against a fake repository and returns the exit code with the
 * fakes.
 *
 * `deps` the gate receives, all synchronous:
 *   root: string                      absolute repository root (prefix of the summary keys)
 *   readJson(path): unknown           parsed JSON of a file; throws when it is missing or unreadable.
 *                                     Called with the `--summary` value and with 'coverage-policy.json'
 *   writePolicy(policy): void         persists the whole policy with the raised floors (only for --write-floors)
 *   writeStepSummary(markdown): void  appends the step-summary Markdown (called once per evaluated run)
 *   log(line): void                   standard output, one call per line
 *   logError(line): void              standard error, one call per line (bad input)
 *   repository                        the facts exclusionFindings needs, repo-relative paths:
 *     exists, readText, buildInputs, setupFiles, importersOf, sourceFiles
 *                                     (`repository` in the second argument overrides single facts)
 *   matchGlob(path, pattern): boolean the glob matcher; the gate finds the helper files as the tracked
 *                                     sources that match some policy.testHelperPatterns entry
 * The gate derives `fileTotals` (per-file totals by repo-relative path from the
 * summary), `lineFloors` (the policy's line floor per layer) and `gatedLayers`
 * itself.
 */
export function runGate(
  argv,
  {
    summary = summaryOf(uniformly(95)),
    policy = policyOf(uniformly(90)),
    repository = {},
    ...overrides
  } = {},
) {
  const files = { [SUMMARY_PATH]: summary, [POLICY_PATH]: policy }
  const deps = {
    root: ROOT,
    readJson: (path) => {
      if (!(path in files)) {
        throw new Error(`ENOENT: ${path}`)
      }
      return files[path]
    },
    writePolicy: vi.fn(),
    writeStepSummary: vi.fn(),
    log: vi.fn(),
    logError: vi.fn(),
    matchGlob: () => false,
    repository: {
      exists: (path) => !UNIT_TEST_FORM.test(path),
      readText: () => '',
      buildInputs: () => [],
      setupFiles: () => [],
      importersOf: () => [],
      sourceFiles: () => [],
      ...repository,
    },
    ...overrides,
  }
  return { code: runCoverageGate(argv, deps), deps }
}

export const GATE_ALL = ['--summary', SUMMARY_PATH, '--all']

export function tableRows(markdown) {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
}

export function loggedText(deps) {
  return deps.log.mock.calls.map(([line]) => line).join('\n')
}
