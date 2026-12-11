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

type Placement = (point: Point) => Point

const keepPlace: Placement = (point) => point
const mirrorPlace: Placement = (point) => ({ x: -point.x, y: point.y })
const ROTATION_RADIANS = Math.PI / 6
const rotatePlace: Placement = (point) => ({
  x: point.x * Math.cos(ROTATION_RADIANS) - point.y * Math.sin(ROTATION_RADIANS),
  y: point.x * Math.sin(ROTATION_RADIANS) + point.y * Math.cos(ROTATION_RADIANS),
})

/** A porch with a railing and no supports, whose north edge is attached and whose sides are `depth` long. */
function shallowPorch(depth: number, place: Placement = keepPlace): Porch {
  const base = samplePorch()
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: LENGTH_MM, y: 0 },
    { x: LENGTH_MM, y: depth },
    { x: 0, y: depth },
  ]
  const porch = samplePorch({
    outline: base.outline.map((edge, index) => ({
      ...edge,
      start: place(corners[index] ?? edge.start),
    })),
    steps: [],
  })
  delete porch.supports
  return porch
}

function attachedIndex(porch: Porch): number {
  return porch.outline.findIndex((edge) => edge.kind === 'attached')
}

function edgeIdAt(porch: Porch, offset: number): string {
  const count = porch.outline.length
  const edge = porch.outline[(attachedIndex(porch) + offset + count) % count]
  if (!edge) throw new Error('outline has no edge at that offset')
  return edge.id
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

function runCountOn(porch: Porch, edgeIds: string[]): number {
  return runsOf(porch).filter((run) => edgeIds.includes(run.edgeId)).length
}

function sideRunCount(porch: Porch): number {
  return runCountOn(porch, [edgeIdAt(porch, -1), edgeIdAt(porch, 1)])
}

function longRunCount(porch: Porch): number {
  return runCountOn(porch, [edgeIdAt(porch, 2)])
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
    const accepted = depths
      .map((depth) => shallowPorch(depth))
      .filter((porch) => acceptedPorch(porch) !== undefined)

    expect(accepted.length).toBeGreaterThan(0)
    accepted.forEach(expectFiniteForwardRuns)
    accepted.forEach((porch) => expect(longRunCount(porch)).toBeGreaterThan(0))
  })

  it.each([
    ['mirrored (clockwise)', mirrorPlace],
    ['rotated', rotatePlace],
  ])('keeps forward runs and no side runs on a %s outline', (_name, place) => {
    const porch = acceptedPorch(shallowPorch(SHORT_DEPTH_MM, place))

    if (!porch) throw new Error('the porch was not accepted')
    expect(sideRunCount(porch)).toBe(0)
    expect(longRunCount(porch)).toBeGreaterThan(0)
    expectFiniteForwardRuns(porch)
  })
})
