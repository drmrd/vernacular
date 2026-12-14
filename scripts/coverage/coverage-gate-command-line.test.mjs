import { describe, expect, it } from 'vitest'
import {
  GATE_ALL,
  ROOT,
  SUMMARY_PATH,
  fileEntry,
  loggedText,
  policyOf,
  runGate,
  summaryOf,
  uniformly,
} from './coverage-gate-test-support.mjs'

describe('runCoverageGate arguments and inputs', () => {
  it('exits 2 when the policy is invalid', () => {
    const policy = policyOf({ ...uniformly(90), core: 120 })

    const { code } = runGate(GATE_ALL, { policy })

    expect(code).toBe(2)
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

    it('exits 2 naming a bare word that is not a flag, and writes nothing', () => {
      const { code, deps } = runGate([...GATE_ALL, 'extra'])

      expect(code).toBe(2)
      expect(deps.logError.mock.calls.flat().join('\n')).toContain('extra')
      expect(deps.writeStepSummary).not.toHaveBeenCalled()
    })

    it('exits 2 for a --layers list whose quotes were left off, naming the word that was cut off', () => {
      const { code, deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/', 'storage/'])

      expect(code).toBe(2)
      expect(deps.logError.mock.calls.flat().join('\n')).toContain('storage/')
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
})
