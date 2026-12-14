import { describe, expect, it, vi } from 'vitest'
import { ViteFactsNeeded as NEEDS_VITE_FACTS, runWithLazyViteFacts } from './gate-process.mjs'

const ARGV = ['--check']
const FACTS = { buildInputs: ['index.html'], setupFiles: ['src/test-setup.ts'] }

function harness({ gate, loadViteFacts = vi.fn().mockResolvedValue(FACTS) }) {
  const deps = vi.fn((facts) => ({ builtFrom: facts }))
  const runCoverageGate = vi.fn(gate)
  return {
    deps,
    loadViteFacts,
    runCoverageGate,
    run: () => runWithLazyViteFacts(ARGV, runCoverageGate, { deps, loadViteFacts }),
  }
}

describe('runWithLazyViteFacts', () => {
  it('runs the gate once and never loads the Vite facts when the gate does not ask for them', async () => {
    const { run, runCoverageGate, loadViteFacts } = harness({ gate: () => 0 })

    await expect(run()).resolves.toBe(0)

    expect(runCoverageGate).toHaveBeenCalledTimes(1)
    expect(loadViteFacts).not.toHaveBeenCalled()
  })

  it('loads the Vite facts once, reruns the gate with deps built from them, and returns the second result', async () => {
    const results = [
      () => {
        throw new NEEDS_VITE_FACTS()
      },
      () => 3,
    ]
    const { run, runCoverageGate, loadViteFacts, deps } = harness({ gate: () => results.shift()() })

    await expect(run()).resolves.toBe(3)

    expect(loadViteFacts).toHaveBeenCalledTimes(1)
    expect(runCoverageGate).toHaveBeenCalledTimes(2)
    expect(deps).toHaveBeenNthCalledWith(1, undefined)
    expect(runCoverageGate.mock.calls[1]).toEqual([ARGV, { builtFrom: FACTS }])
  })

  it('rethrows an error that is not the Vite-facts request without loading the facts', async () => {
    const failure = new Error('policy file unreadable')
    const { run, loadViteFacts } = harness({
      gate: () => {
        throw failure
      },
    })

    await expect(run()).rejects.toBe(failure)

    expect(loadViteFacts).not.toHaveBeenCalled()
  })

  it('rejects with the error when loading the Vite facts fails', async () => {
    const failure = new Error('vite config broke')
    const { run, runCoverageGate } = harness({
      gate: () => {
        throw new NEEDS_VITE_FACTS()
      },
      loadViteFacts: vi.fn().mockRejectedValue(failure),
    })

    await expect(run()).rejects.toBe(failure)

    expect(runCoverageGate).toHaveBeenCalledTimes(1)
  })
})
