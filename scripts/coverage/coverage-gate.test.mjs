import { describe, expect, it, vi } from 'vitest'
import { runCoverageGate } from './coverage-gate.mjs'

const ROOT = '/repo'
const POLICY_PATH = 'coverage-policy.json'
const SUMMARY_PATH = 'coverage/coverage-summary.json'
const ALL_LAYERS = ['core', 'storage', 'session', 'engine', 'bridge', 'editor', 'app']
const METRICS = ['lines', 'statements', 'functions', 'branches']
const UNIT_TEST_FORM = /\.(?:test\.tsx?|browser\.test\.ts)$/

/** One json-summary file entry: every metric covers `covered` of `total`. */
function fileEntry(covered, total = 100) {
  return Object.fromEntries(
    METRICS.map((metric) => [metric, { total, covered, skipped: 0, pct: (covered * 100) / total }]),
  )
}

/** A json-summary: one file per layer at `/repo/<layer>/index.ts`, keyed by absolute path, plus extras. */
function summaryOf(percentByLayer, extraFiles = {}) {
  const files = Object.fromEntries(
    Object.entries(percentByLayer).map(([layer, covered]) => [`${ROOT}/${layer}/index.ts`, fileEntry(covered)]),
  )
  return { total: fileEntry(0), ...files, ...extraFiles }
}

function floorsOf(floorByLayer) {
  return Object.fromEntries(
    Object.entries(floorByLayer).map(([layer, floor]) => [
      layer,
      Object.fromEntries(METRICS.map((metric) => [metric, floor])),
    ]),
  )
}

function uniformly(value) {
  return Object.fromEntries(ALL_LAYERS.map((layer) => [layer, value]))
}

function policyOf(floorByLayer, exclusions = []) {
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
 *     exists, readText, buildInputs, setupFiles, importersOf, helperFiles, sourceFiles
 * The gate derives `fileTotals` (per-file totals by repo-relative path from the
 * summary), `lineFloors` (the policy's line floor per layer) and `gatedLayers`
 * itself.
 */
function runGate(argv, { summary = summaryOf(uniformly(95)), policy = policyOf(uniformly(90)), ...overrides } = {}) {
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
    repository: {
      exists: (path) => !UNIT_TEST_FORM.test(path),
      readText: () => '',
      buildInputs: () => [],
      setupFiles: () => [],
      importersOf: () => [],
      helperFiles: () => [],
      sourceFiles: () => [],
    },
    ...overrides,
  }
  return { code: runCoverageGate(argv, deps), deps }
}

const GATE_ALL = ['--summary', SUMMARY_PATH, '--all']

function tableRows(markdown) {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
}

function loggedText(deps) {
  return deps.log.mock.calls.map(([line]) => line).join('\n')
}

describe('runCoverageGate', () => {
  it('exits 0 when every gated layer meets its floors and no exclusion is stale', () => {
    const { code } = runGate(GATE_ALL)

    expect(code).toBe(0)
  })

  it('exits 1 when a gated layer measures below its floor', () => {
    const { code } = runGate(GATE_ALL, { summary: summaryOf({ ...uniformly(95), storage: 80 }) })

    expect(code).toBe(1)
  })

  it('reports the layer and metric of each floor finding', () => {
    const { deps } = runGate(GATE_ALL, { summary: summaryOf({ ...uniformly(95), storage: 80 }) })

    expect(loggedText(deps)).toMatch(/storage.*lines/)
  })

  it('gates only the layers named by --layers, ignoring the test directories select-tests adds', () => {
    const summary = summaryOf({ ...uniformly(95), storage: 80 })

    const { code } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/ editor/ tests/ scripts/'], { summary })

    expect(code).toBe(0)
  })

  it('exits 1 when a layer named by --layers is below its floor', () => {
    const summary = summaryOf({ ...uniformly(95), storage: 80 })

    const { code } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/ storage/ tests/'], { summary })

    expect(code).toBe(1)
  })

  it('exits 1 when a gated layer has no measured files', () => {
    const { storage, ...withoutStorage } = uniformly(95)

    const { code } = runGate(GATE_ALL, { summary: summaryOf(withoutStorage) })

    expect(code).toBe(1)
  })

  it('exits 1 when a gated layer has no floor in the policy', () => {
    const { storage, ...withoutStorageFloor } = uniformly(90)

    const { code } = runGate(GATE_ALL, { policy: policyOf(withoutStorageFloor) })

    expect(code).toBe(1)
  })

  it('exits 1 when an exclusion names a file that no longer exists', () => {
    const exclusion = { file: 'src/main.tsx', kind: 'build-entry', reason: 'The page entry.' }
    const repository = {
      exists: () => false,
      readText: () => '',
      buildInputs: () => ['src/main.tsx'],
      setupFiles: () => [],
      importersOf: () => [],
      helperFiles: () => [],
      sourceFiles: () => [],
    }

    const { code } = runGate(GATE_ALL, { policy: policyOf(uniformly(90), [exclusion]), repository })

    expect(code).toBe(1)
  })

  it('exits 1 when an excluded file measures at or above its layer line floor', () => {
    const exclusion = {
      file: 'bridge/live-view.tsx',
      kind: 'e2e-only',
      reason: 'Only the browser suite runs it.',
      proof: 'e2e/tests/live-view.spec.ts',
    }
    const summary = summaryOf(uniformly(95), { [`${ROOT}/bridge/live-view.tsx`]: fileEntry(100) })

    const { code } = runGate(GATE_ALL, { summary, policy: policyOf(uniformly(90), [exclusion]) })

    expect(code).toBe(1)
  })

  it('leaves an excluded file out of its layer total', () => {
    const exclusion = {
      file: 'bridge/live-view.tsx',
      kind: 'e2e-only',
      reason: 'Only the browser suite runs it.',
      proof: 'e2e/tests/live-view.spec.ts',
    }
    const summary = summaryOf(uniformly(95), { [`${ROOT}/bridge/live-view.tsx`]: fileEntry(0) })
    const policy = policyOf({ ...uniformly(90), bridge: 95 }, [exclusion])

    const { code } = runGate(GATE_ALL, { summary, policy })

    expect(code).toBe(0)
  })

  it('exits 2 when the summary file cannot be read', () => {
    const { code, deps } = runGate(['--summary', 'coverage/missing.json', '--all'])

    expect(code).toBe(2)
    expect(deps.logError).toHaveBeenCalled()
  })

  it('exits 2 when no --summary path is given', () => {
    const { code } = runGate(['--all'])

    expect(code).toBe(2)
  })

  it('exits 2 when the policy is invalid', () => {
    const policy = policyOf({ ...uniformly(90), core: 120 })

    const { code } = runGate(GATE_ALL, { policy })

    expect(code).toBe(2)
  })

  it('exits 2 when neither --layers nor --all is given', () => {
    const { code } = runGate(['--summary', SUMMARY_PATH])

    expect(code).toBe(2)
  })

  it('exits 2 when --layers names a directory that is not a layer', () => {
    const { code } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/ bogus/'])

    expect(code).toBe(2)
  })

  it('writes a step-summary table of layer, metric, percent, floor, and headroom', () => {
    const summary = summaryOf({ ...uniformly(95), core: 98 })
    const policy = policyOf({ ...uniformly(90), core: 95 })

    const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/'], { summary, policy })

    const [markdown] = deps.writeStepSummary.mock.calls[0]
    const rows = tableRows(markdown)
    expect(rows[0]).toEqual(['Layer', 'Metric', 'Percent', 'Floor', 'Headroom'])
    expect(rows).toContainEqual(['core', 'lines', '98.00', '95', '3.00'])
  })

  it('does not write the policy unless --write-floors is given', () => {
    const { deps } = runGate(GATE_ALL)

    expect(deps.writePolicy).not.toHaveBeenCalled()
  })

  it('writes the raised floors back to the policy with --write-floors and exits 0 when clean', () => {
    const { code, deps } = runGate([...GATE_ALL, '--write-floors'])

    expect(code).toBe(0)
    expect(deps.writePolicy).toHaveBeenCalledTimes(1)
    const [written] = deps.writePolicy.mock.calls[0]
    expect(written.floors).toEqual(floorsOf(uniformly(95)))
  })

  it('still exits 1 on a finding after writing the floors with --write-floors', () => {
    const summary = summaryOf({ ...uniformly(95), storage: 80 })

    const { code, deps } = runGate([...GATE_ALL, '--write-floors'], { summary })

    expect(code).toBe(1)
    const [written] = deps.writePolicy.mock.calls[0]
    expect(written.floors.storage).toEqual(floorsOf({ storage: 90 }).storage)
    expect(written.floors.core).toEqual(floorsOf({ core: 95 }).core)
  })
})
