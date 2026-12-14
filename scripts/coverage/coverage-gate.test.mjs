import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { runCoverageGate } from './coverage-gate.mjs'

const ROOT = '/repo'
const POLICY_PATH = 'coverage-policy.json'
const SUMMARY_PATH = 'coverage/coverage-summary.json'
const ALL_LAYERS = ['core', 'storage', 'session', 'engine', 'bridge', 'editor', 'app']
const METRICS = ['lines', 'statements', 'functions', 'branches']
const UNIT_TEST_FORM = /\.(?:test\.tsx?|browser\.test\.ts)$/
const GATE_SCRIPT = resolve(process.cwd(), 'scripts/coverage/coverage-gate.mjs')

/** One json-summary file entry: every metric covers `covered` of `total`. */
function fileEntry(covered, total = 100) {
  return Object.fromEntries(
    METRICS.map((metric) => [metric, { total, covered, skipped: 0, pct: (covered * 100) / total }]),
  )
}

/** A json-summary: one file per layer at `/repo/<layer>/index.ts`, keyed by absolute path, plus extras. */
function summaryOf(percentByLayer, extraFiles = {}) {
  const files = Object.fromEntries(
    Object.entries(percentByLayer).map(([layer, covered]) => [
      `${ROOT}/${layer}/index.ts`,
      fileEntry(covered),
    ]),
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
 *     exists, readText, buildInputs, setupFiles, importersOf, sourceFiles
 *                                     (`repository` in the second argument overrides single facts)
 *   matchGlob(path, pattern): boolean the glob matcher; the gate finds the helper files as the tracked
 *                                     sources that match some policy.testHelperPatterns entry
 * The gate derives `fileTotals` (per-file totals by repo-relative path from the
 * summary), `lineFloors` (the policy's line floor per layer) and `gatedLayers`
 * itself.
 */
function runGate(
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

const GATE_ALL = ['--summary', SUMMARY_PATH, '--all']

function tableRows(markdown) {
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

    expect(deps.log).toHaveBeenCalledWith('storage lines is 80.00 percent, below the floor of 90')
  })

  it('gates only the layers named by --layers, ignoring the test directories select-tests adds', () => {
    const summary = summaryOf({ ...uniformly(95), storage: 80 })

    const { code } = runGate(
      ['--summary', SUMMARY_PATH, '--layers', 'core/ editor/ tests/ scripts/'],
      { summary },
    )

    expect(code).toBe(0)
  })

  it('exits 1 when a layer named by --layers is below its floor', () => {
    const summary = summaryOf({ ...uniformly(95), storage: 80 })

    const { code } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/ storage/ tests/'], {
      summary,
    })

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
    const repository = { exists: () => false, buildInputs: () => ['src/main.tsx'] }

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

  describe('the test helper files', () => {
    const helper = 'core/testing/make-plan.ts'
    const product = 'core/plan/build-plan.ts'
    const matchesTestingFolder = (path, pattern) =>
      pattern === '**/testing/**' && path.includes('/testing/')

    it('finds a helper file as a tracked source that matches a helper pattern under the given matcher', () => {
      const repository = {
        sourceFiles: () => [helper, product],
        importersOf: (file) => (file === helper ? [product] : []),
      }

      const { code, deps } = runGate(GATE_ALL, { repository, matchGlob: matchesTestingFolder })

      expect(code).toBe(1)
      expect(deps.log.mock.calls).toEqual([
        [`${helper}: helper-in-product: A product file imports this test helper.`],
      ])
    })

    it('treats a tracked source that no pattern matches as a product file, not a helper', () => {
      const repository = {
        sourceFiles: () => [helper, product],
        importersOf: (file) => (file === helper ? [product] : []),
      }

      const { code, deps } = runGate(GATE_ALL, { repository, matchGlob: () => false })

      expect(code).toBe(0)
      expect(deps.log).not.toHaveBeenCalled()
    })

    it('asks the matcher about each tracked source with each of the policy helper patterns', () => {
      const policy = {
        ...policyOf(uniformly(90)),
        testHelperPatterns: ['core/first/**', 'core/second/**'],
      }
      const matchGlob = vi.fn(() => false)

      runGate(GATE_ALL, { policy, matchGlob, repository: { sourceFiles: () => ['core/wall.ts'] } })

      expect(matchGlob.mock.calls).toEqual([
        ['core/wall.ts', 'core/first/**'],
        ['core/wall.ts', 'core/second/**'],
      ])
    })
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
  describe('the --layers list', () => {
    const BELOW_FLOOR_IN_STORAGE = summaryOf({ ...uniformly(95), storage: 80 })

    function gateLayers(paths, options = { summary: BELOW_FLOOR_IN_STORAGE }) {
      return runGate(['--summary', SUMMARY_PATH, '--layers', paths], options)
    }

    it('decides each path by its first segment, so a folder below an ignored directory is ignored', () => {
      const { code, deps } = gateLayers('core/ scripts/pack/')

      expect(code).toBe(0)
      expect(deps.logError).not.toHaveBeenCalled()
    })

    it('ignores the storybook directory and any folder below tests', () => {
      const { code } = gateLayers('core/ .storybook/ tests/architecture/')

      expect(code).toBe(0)
    })

    it('exits by the findings of the layers that remain after the ignored paths are dropped', () => {
      const { code } = gateLayers('storage/ scripts/pack/')

      expect(code).toBe(1)
    })

    it('reads a path with doubled or repeated trailing slashes as the layer', () => {
      expect(gateLayers('core// editor///').code).toBe(0)
      expect(gateLayers('storage//').code).toBe(1)
    })

    it('reads a list with leading, trailing, and repeated whitespace', () => {
      expect(gateLayers('  core/   editor/  ').code).toBe(0)
    })

    it('gates no layer, says so, and writes no step summary when only ignored directories are named', () => {
      const { code, deps } = gateLayers('tests/ scripts/')

      expect(code).toBe(0)
      expect(loggedText(deps)).toMatch(/no layer gated/i)
      expect(deps.writeStepSummary).not.toHaveBeenCalled()
    })

    it('does not say that no layer is gated when a layer is', () => {
      const { deps } = gateLayers('core/ tests/')

      expect(loggedText(deps)).not.toMatch(/no layer gated/i)
    })
  })

  describe('the command line', () => {
    it('reads the flags in any order', () => {
      expect(runGate(['--all', '--summary', SUMMARY_PATH]).code).toBe(0)
      expect(runGate(['--write-floors', '--layers', 'core/', '--summary', SUMMARY_PATH]).code).toBe(
        0,
      )
    })

    it('exits 2 with a message naming an unknown flag, and writes nothing', () => {
      const { code, deps } = runGate([...GATE_ALL, '--write-floor'])

      expect(code).toBe(2)
      expect(deps.logError.mock.calls).toEqual([['Unknown option: --write-floor']])
      expect(deps.writeStepSummary).not.toHaveBeenCalled()
      expect(deps.writePolicy).not.toHaveBeenCalled()
    })

    it('ignores a bare word that is not a flag', () => {
      const { code, deps } = runGate([...GATE_ALL, 'extra'])

      expect(code).toBe(0)
      expect(deps.logError).not.toHaveBeenCalled()
    })

    it('names every unknown flag in the message', () => {
      const { deps } = runGate([...GATE_ALL, '--fix', '--verbose'])

      expect(deps.logError.mock.calls).toEqual([['Unknown option: --fix, --verbose']])
    })
  })

  describe('bad input', () => {
    function badInput(argv, options) {
      const { code, deps } = runGate(argv, options)
      expect(code).toBe(2)
      expect(deps.writeStepSummary).not.toHaveBeenCalled()
      return deps.logError.mock.calls
    }

    it('asks for --summary when none is given', () => {
      expect(badInput(['--all'])).toEqual([['Pass --summary <path>.']])
    })

    it('asks for --summary when the flag has no value', () => {
      expect(badInput(['--all', '--summary'])).toEqual([['Pass --summary <path>.']])
    })

    it('asks for --layers or --all when neither is given', () => {
      expect(badInput(['--summary', SUMMARY_PATH])).toEqual([['Pass --layers "<paths>" or --all.']])
    })

    it('names every path that is not a layer', () => {
      const calls = badInput(['--summary', SUMMARY_PATH, '--layers', 'core/ bogus/ nope/'])

      expect(calls).toEqual([['Not a layer: bogus, nope']])
    })

    it('names the summary path and the reason when the summary cannot be read', () => {
      expect(badInput(['--summary', 'coverage/missing.json', '--all'])).toEqual([
        ['Cannot read the coverage summary coverage/missing.json: ENOENT: coverage/missing.json'],
      ])
    })

    it('names the policy path and the reason when the policy cannot be read, even for a thrown string', () => {
      const readJson = (path) => {
        if (path === SUMMARY_PATH) {
          return summaryOf(uniformly(95))
        }
        throw 'disk gone'
      }

      expect(badInput(GATE_ALL, { readJson })).toEqual([
        ['Cannot read the policy coverage-policy.json: disk gone'],
      ])
    })

    it('lists each problem of an invalid policy on its own line', () => {
      const policy = {
        floors: { core: { lines: 120, statements: 150 } },
        testHelperPatterns: [],
        exclusions: [],
      }

      expect(badInput(GATE_ALL, { policy })).toEqual([
        [
          'coverage-policy.json has problems:\n' +
            'floors: core lines is 120, not a number between 0 and 100\n' +
            'floors: core statements is 150, not a number between 0 and 100',
        ],
      ])
    })

    it.each([
      ['null', null],
      ['an array', []],
      ['a string', 'coverage'],
    ])('rejects a summary that is %s', (_name, summary) => {
      expect(badInput(GATE_ALL, { summary })).toEqual([
        [
          'The coverage summary coverage/coverage-summary.json must be a JSON object keyed by file path.',
        ],
      ])
    })

    it('names the file and the metric of a summary entry that lacks a metric', () => {
      const { branches, ...withoutBranches } = fileEntry(95)
      const summary = summaryOf(uniformly(95), { [`${ROOT}/core/wall.ts`]: withoutBranches })

      expect(badInput(GATE_ALL, { summary })).toEqual([
        ['The coverage summary entry /repo/core/wall.ts has no branches totals.'],
      ])
    })

    it.each([
      ['has no numbers', {}],
      ['has no total', { covered: 5 }],
      ['has no covered count', { total: 10 }],
      ['has a covered count that is text', { covered: '5', total: 10 }],
    ])('names the file and the metric of a summary entry whose metric %s', (_name, lines) => {
      const summary = summaryOf(uniformly(95), {
        [`${ROOT}/core/wall.ts`]: { ...fileEntry(95), lines },
      })

      expect(badInput(GATE_ALL, { summary })).toEqual([
        ['The coverage summary entry /repo/core/wall.ts has no numeric lines totals.'],
      ])
    })

    it.each([
      ['null', null],
      ['text', 'covered'],
    ])('exits 2 for a summary entry that is %s instead of an object of metrics', (_name, entry) => {
      const summary = summaryOf(uniformly(95), { [`${ROOT}/core/wall.ts`]: entry })

      const [[message]] = badInput(GATE_ALL, { summary })

      expect(message).toMatch(
        /^The coverage summary entry \/repo\/core\/wall\.ts has no (numeric )?lines totals\.$/,
      )
    })

    it('lets an error that is not bad input escape instead of turning it into an exit code', () => {
      const writeStepSummary = () => {
        throw new Error('disk full')
      }

      expect(() => runGate(GATE_ALL, { writeStepSummary })).toThrow('disk full')
    })
  })

  describe('the log', () => {
    it('says which layer and metric is below its floor and by what numbers', () => {
      const { deps } = runGate(GATE_ALL, { summary: summaryOf({ ...uniformly(95), storage: 80 }) })

      expect(deps.log.mock.calls).toContainEqual([
        'storage lines is 80.00 percent, below the floor of 90',
      ])
      expect(deps.log.mock.calls).toContainEqual([
        'storage branches is 80.00 percent, below the floor of 90',
      ])
    })

    it('says that a layer has no floor in the policy', () => {
      const { storage, ...withoutStorageFloor } = uniformly(90)

      const { deps } = runGate(GATE_ALL, { policy: policyOf(withoutStorageFloor) })

      expect(deps.log.mock.calls).toContainEqual([
        'storage lines is 95.00 percent and has no floor in coverage-policy.json',
      ])
    })

    it('says that a layer has no coverage measurements', () => {
      const { storage, ...withoutStorage } = uniformly(95)

      const { deps } = runGate(GATE_ALL, { summary: summaryOf(withoutStorage) })

      expect(deps.log.mock.calls).toEqual([['storage has no coverage measurements']])
    })

    it('prints each exclusion finding as file, check, and reason', () => {
      const exclusion = {
        file: 'bridge/live-view.tsx',
        kind: 'e2e-only',
        reason: 'Only the browser suite runs it.',
        proof: 'e2e/tests/live-view.spec.ts',
      }
      const summary = summaryOf(uniformly(95), { [`${ROOT}/bridge/live-view.tsx`]: fileEntry(100) })

      const { deps } = runGate(GATE_ALL, { summary, policy: policyOf(uniformly(90), [exclusion]) })

      expect(deps.log.mock.calls).toEqual([
        [
          'bridge/live-view.tsx: now-covered: Measured line coverage reaches the layer floor, so the exclusion is unneeded.',
        ],
      ])
    })

    it.each(['/repo/', '/repo//'])(
      'matches the summary to the exclusions when the root is %s',
      (root) => {
        const exclusion = {
          file: 'bridge/live-view.tsx',
          kind: 'e2e-only',
          reason: 'Only the browser suite runs it.',
          proof: 'e2e/tests/live-view.spec.ts',
        }
        const summary = summaryOf(uniformly(95), {
          [`${ROOT}/bridge/live-view.tsx`]: fileEntry(100),
        })

        const { deps } = runGate(GATE_ALL, {
          summary,
          root,
          policy: policyOf(uniformly(90), [exclusion]),
        })

        expect(loggedText(deps)).toContain('bridge/live-view.tsx: now-covered:')
      },
    )

    it('logs nothing on a clean run', () => {
      const { deps } = runGate(GATE_ALL)

      expect(deps.log).not.toHaveBeenCalled()
    })

    it('logs each metric of a layer with headroom when --write-floors is given', () => {
      const { code, deps } = runGate([
        '--summary',
        SUMMARY_PATH,
        '--layers',
        'core/',
        '--write-floors',
      ])

      expect(code).toBe(0)
      expect(deps.log).toHaveBeenCalledTimes(METRICS.length)
      for (const metric of METRICS) {
        expect(loggedText(deps)).toMatch(new RegExp(`core.*${metric}`))
      }
    })

    it('says how many points each metric is above its floor when --write-floors is given', () => {
      const summary = summaryOf({ ...uniformly(95), core: 98 })
      const policy = policyOf({ ...uniformly(90), core: 95 })

      const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/', '--write-floors'], {
        summary,
        policy,
      })

      expect(deps.log.mock.calls).toContainEqual([
        'core lines is 98.00 percent, 3.00 points above the floor of 95',
      ])
    })

    it('logs no headroom for a metric less than a point above its floor', () => {
      const summary = summaryOf({ ...uniformly(95), core: 90 })

      const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/', '--write-floors'], {
        summary,
      })

      expect(deps.log).not.toHaveBeenCalled()
    })
  })

  describe('the step summary', () => {
    it('separates the header from the rows with a Markdown rule', () => {
      const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/'])

      const [markdown] = deps.writeStepSummary.mock.calls[0]
      expect(markdown.split('\n').slice(0, 2)).toEqual([
        '| Layer | Metric | Percent | Floor | Headroom |',
        '| --- | --- | --- | --- | --- |',
      ])
    })

    it('shows no floor and no headroom for a layer the policy has no floor for', () => {
      const { storage, ...withoutStorageFloor } = uniformly(90)

      const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'storage/'], {
        policy: policyOf(withoutStorageFloor),
      })

      const [markdown] = deps.writeStepSummary.mock.calls[0]
      expect(tableRows(markdown)).toContainEqual(['storage', 'lines', '95.00', 'none', 'n/a'])
    })
  })

  describe('as a script', () => {
    it('runs the gate and exits 2 with its message when started with no arguments', () => {
      const result = spawnSync(process.execPath, [GATE_SCRIPT], { cwd: tmpdir(), encoding: 'utf8' })

      expect(result.status).toBe(2)
      expect(result.stderr).toBe('Pass --summary <path>.\n')
    })
  })
})
