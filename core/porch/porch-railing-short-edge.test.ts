import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchLevels } from './porch-levels'
import { porchRailing, type PorchRailingRun } from './porch-railing'
import { acceptedPorch } from './porch-rules'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const LENGTH_MM = 6000
const SHORT_DEPTH_MM = 100
const SHALLOWER_DEPTH_MM = 80
const LARGEST_TABLE_DEPTH_MM = 150

/** A porch with a railing and no supports, whose north edge is attached and whose sides are `depth` long. */
function shallowPorch(depth: number): Porch {
  const base = samplePorch()
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: LENGTH_MM, y: 0 },
    { x: LENGTH_MM, y: depth },
    { x: 0, y: depth },
  ]
  const porch = samplePorch({
    outline: base.outline.map((edge, index) => ({ ...edge, start: corners[index] ?? edge.start })),
    steps: [],
  })
  delete porch.supports
  return porch
}

function runsOf(porch: Porch): PorchRailingRun[] {
  return porchRailing(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT))
}

function alongEdge(porch: Porch, run: PorchRailingRun): number {
  const index = porch.outline.findIndex((edge) => edge.id === run.edgeId)
  const start = porch.outline[index]?.start
  const end = porch.outline[(index + 1) % porch.outline.length]?.start
  if (!start || !end) throw new Error(`unknown edge ${run.edgeId}`)
  return (run.to.x - run.from.x) * (end.x - start.x) + (run.to.y - run.from.y) * (end.y - start.y)
}

function expectFiniteForwardRuns(porch: Porch): void {
  runsOf(porch).forEach((run) => {
    const points = [run.from, run.to, ...run.balusters]
    points.forEach((point) => {
      expect(Number.isFinite(point.x)).toBe(true)
      expect(Number.isFinite(point.y)).toBe(true)
    })
    expect(alongEdge(porch, run)).toBeGreaterThan(0)
  })
}

function sideRunCount(porch: Porch): number {
  return runsOf(porch).filter((run) => run.edgeId === 'east' || run.edgeId === 'west').length
}

describe('porchRailing on a porch with a short open edge and no supports', () => {
  it('leaves out the side runs of a porch 100 millimeters deep', () => {
    const porch = shallowPorch(SHORT_DEPTH_MM)

    expect(acceptedPorch(porch)).toBeDefined()
    expect(sideRunCount(porch)).toBe(0)
    expectFiniteForwardRuns(porch)
  })

  it('leaves out the side runs of a porch 80 millimeters deep instead of reversing them', () => {
    const porch = shallowPorch(SHALLOWER_DEPTH_MM)

    expect(acceptedPorch(porch)).toBeDefined()
    expect(sideRunCount(porch)).toBe(0)
    expectFiniteForwardRuns(porch)
  })

  it('gives only finite runs that point along their edge for every depth up to 150 millimeters', () => {
    const depths = Array.from({ length: LARGEST_TABLE_DEPTH_MM }, (_, index) => index + 1)
    const accepted = depths.map(shallowPorch).filter((porch) => acceptedPorch(porch) !== undefined)

    expect(accepted.length).toBeGreaterThan(0)
    accepted.forEach(expectFiniteForwardRuns)
  })
})
