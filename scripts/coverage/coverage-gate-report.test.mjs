import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  GATE_ALL,
  LIVE_VIEW_EXCLUSION,
  METRICS,
  ROOT,
  SUMMARY_PATH,
  fileEntry,
  loggedText,
  policyOf,
  runGate,
  summaryOf,
  tableRows,
  uniformly,
} from './coverage-gate-test-support.mjs'

const GATE_SCRIPT = resolve(import.meta.dirname, 'coverage-gate.mjs')

describe('runCoverageGate report', () => {
  it('writes a step-summary table of layer, metric, percent, floor, and headroom', () => {
    const summary = summaryOf({ ...uniformly(95), core: 98 })
    const policy = policyOf({ ...uniformly(90), core: 95 })

    const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/'], { summary, policy })

    const [markdown] = deps.writeStepSummary.mock.calls[0]
    const rows = tableRows(markdown)
    expect(rows[0]).toEqual(['Layer', 'Metric', 'Percent', 'Floor', 'Headroom'])
    expect(rows).toContainEqual(['core', 'lines', '98.00', '95', '3.00'])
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
      const exclusion = LIVE_VIEW_EXCLUSION
      const summary = summaryOf(uniformly(95), {
        [`${ROOT}/${LIVE_VIEW_EXCLUSION.file}`]: fileEntry(100),
      })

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
        const exclusion = LIVE_VIEW_EXCLUSION
        const summary = summaryOf(uniformly(95), {
          [`${ROOT}/${LIVE_VIEW_EXCLUSION.file}`]: fileEntry(100),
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
    it('leaves a gated layer with no executable lines out of the table, as the log says it is unmeasured', () => {
      const summary = summaryOf(uniformly(95), { [`${ROOT}/storage/index.ts`]: fileEntry(0, 0) })

      const { deps } = runGate(['--summary', SUMMARY_PATH, '--layers', 'core/ storage/'], {
        summary,
      })

      expect(loggedText(deps)).toContain('storage has no coverage measurements')
      const [markdown] = deps.writeStepSummary.mock.calls[0]
      expect(tableRows(markdown).filter(([layer]) => layer === 'storage')).toEqual([])
    })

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
