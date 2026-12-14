import { describe, expect, it, vi } from 'vitest'
import {
  GATE_ALL,
  LIVE_VIEW_EXCLUSION,
  ROOT,
  SUMMARY_PATH,
  fileEntry,
  floorsOf,
  policyOf,
  runGate,
  summaryOf,
  uniformly,
} from './coverage-gate-test-support.mjs'

describe('runCoverageGate', () => {
  it('exits 0 when every gated layer meets its floors and no exclusion is stale', () => {
    const { code } = runGate(GATE_ALL)

    expect(code).toBe(0)
  })

  it('exits 1 when a gated layer measures below its floor', () => {
    const { code } = runGate(GATE_ALL, { summary: summaryOf({ ...uniformly(95), storage: 80 }) })

    expect(code).toBe(1)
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
    const exclusion = LIVE_VIEW_EXCLUSION
    const summary = summaryOf(uniformly(95), {
      [`${ROOT}/${LIVE_VIEW_EXCLUSION.file}`]: fileEntry(100),
    })

    const { code } = runGate(GATE_ALL, { summary, policy: policyOf(uniformly(90), [exclusion]) })

    expect(code).toBe(1)
  })

  it('leaves an excluded file out of its layer total', () => {
    const exclusion = LIVE_VIEW_EXCLUSION
    const summary = summaryOf(uniformly(95), {
      [`${ROOT}/${LIVE_VIEW_EXCLUSION.file}`]: fileEntry(0),
    })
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
