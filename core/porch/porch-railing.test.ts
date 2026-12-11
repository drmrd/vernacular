import { describe, expect, it } from 'vitest'
import { DERIVED_COORDINATE_GRID_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { BALUSTER_WIDTH_MM } from './porch-dimensions'
import { porchLevels } from './porch-levels'
import { porchRailing, type PorchRailingRun } from './porch-railing'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const DECK_TOP_MM = -450
const RAILING_TOP_MM = 450
const RUN_COUNT = 4
const BALUSTER_COUNT = 14
const REQUIRED_MAXIMUM_GAP_MM = 100
const CLEAR_LENGTH_MM = 1950
const FIRST_RUN_START_X_MM = 225
const TALL_PIER_HEIGHT_MM = 900
const OVERLAPPING_COLUMN_WIDTH_MM = 150
const OVERLAPPING_SPACING_MM = 100
const OVERLAPPING_PIER_WIDTH_MM = 300
const GRID_MULTIPLE_TOLERANCE_MM = 1e-9
const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)

function runsOf(porch: Porch): PorchRailingRun[] {
  return porchRailing(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT))
}

function runsOn(porch: Porch, edgeId: string): PorchRailingRun[] {
  return runsOf(porch).filter((run) => run.edgeId === edgeId)
}

function withoutKey(porch: Porch, key: 'roof' | 'supports' | 'railing'): Porch {
  const copy = { ...porch }
  delete copy[key]
  return copy
}

function expectPoint(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, DECIMAL_PLACES)
  expect(actual?.y).toBeCloseTo(expected.y, DECIMAL_PLACES)
}

function expectRun(run: PorchRailingRun | undefined, from: Point, to: Point): void {
  expectPoint(run?.from, from)
  expectPoint(run?.to, to)
}

function expectOnGrid(value: number): void {
  const nearestMultiple =
    Math.round(value / DERIVED_COORDINATE_GRID_MM) * DERIVED_COORDINATE_GRID_MM
  expect(Math.abs(value - nearestMultiple)).toBeLessThan(GRID_MULTIPLE_TOLERANCE_MM)
}

function lengthAlongEdge(porch: Porch, run: PorchRailingRun): number {
  const index = porch.outline.findIndex((edge) => edge.id === run.edgeId)
  const start = porch.outline[index]?.start
  const end = porch.outline[(index + 1) % porch.outline.length]?.start
  if (!start || !end) throw new Error(`unknown edge ${run.edgeId}`)
  const edgeLength = Math.hypot(end.x - start.x, end.y - start.y)
  const along =
    (run.to.x - run.from.x) * (end.x - start.x) + (run.to.y - run.from.y) * (end.y - start.y)
  return along / edgeLength
}

function onlyRun(porch: Porch, edgeId: string): PorchRailingRun {
  const [run, ...others] = runsOn(porch, edgeId)
  if (!run || others.length > 0) throw new Error(`expected one run on ${edgeId}`)
  return run
}

describe('porchRailing', () => {
  it('runs the railing between the columns and leaves the flight and the wall edge open', () => {
    const runs = runsOf(samplePorch())

    expect(runs).toHaveLength(RUN_COUNT)
    expect(runs.map((run) => run.edgeId)).toEqual(['south', 'south', 'east', 'west'])
    expectRun(runs.at(0), { x: 225, y: 150 }, { x: 2175, y: 150 })
    expectRun(runs.at(1), { x: 3825, y: 150 }, { x: 5775, y: 150 })
    expectRun(runs.at(2), { x: 5850, y: 225 }, { x: 5850, y: 2175 })
    expectRun(runs.at(3), { x: 150, y: 2175 }, { x: 150, y: 225 })
    runs.forEach((run) => expect([run.deckTop, run.top]).toEqual([DECK_TOP_MM, RAILING_TOP_MM]))
  })

  it('spaces the balusters of a run in equal gaps of at most 100 millimeters', () => {
    const run = runsOn(samplePorch(), 'south').at(0)
    const centers = run?.balusters ?? []
    const gapCount = BALUSTER_COUNT + 1
    const gap = (CLEAR_LENGTH_MM - BALUSTER_COUNT * BALUSTER_WIDTH_MM) / gapCount

    expect(centers).toHaveLength(BALUSTER_COUNT)
    expect(gap).toBeLessThanOrEqual(REQUIRED_MAXIMUM_GAP_MM)
    centers.forEach((center, index) => {
      const expectedX = FIRST_RUN_START_X_MM + gap * (index + 1) + BALUSTER_WIDTH_MM * (index + 0.5)
      expectPoint(center, { x: expectedX, y: 150 })
    })
  })

  it('ends a run at the pier face when the piers rise above the deck', () => {
    const porch = samplePorch({
      supports: {
        shape: 'square',
        columnWidth: 150,
        maximumSpacing: 2400,
        pierHeight: TALL_PIER_HEIGHT_MM,
        pierWidth: 300,
      },
    })
    const runs = runsOn(porch, 'south')

    expectRun(runs.at(0), { x: 300, y: 150 }, { x: 2100, y: 150 })
  })

  it('has no run when the porch has no railing', () => {
    expect(runsOf(withoutKey(samplePorch(), 'railing'))).toEqual([])
  })

  it('keeps the same runs when the porch has no roof', () => {
    const roofed = samplePorch()

    expect(runsOf(withoutKey(roofed, 'roof'))).toEqual(runsOf(roofed))
  })

  it('stands on the line inside the deck edge, from end to end, when there are no supports', () => {
    const south = runsOn(withoutKey(samplePorch(), 'supports'), 'south')

    expect(south).toHaveLength(2)
    expectRun(south.at(0), { x: 50, y: 50 }, { x: 2400, y: 50 })
    expectRun(south.at(1), { x: 3600, y: 50 }, { x: 5950, y: 50 })
  })

  it('runs the side railing to the wall line when the beam bears on a ledger', () => {
    const porch = samplePorch({ wallTie: 'ledger' })

    expectRun(onlyRun(porch, 'east'), { x: 5850, y: 225 }, { x: 5850, y: 2400 })
    expectRun(onlyRun(porch, 'west'), { x: 150, y: 2400 }, { x: 150, y: 225 })
  })

  it('runs the side railing to the wall end of a ledger tie when there are no supports', () => {
    const porch = withoutKey(samplePorch({ wallTie: 'ledger' }), 'supports')

    expectRun(onlyRun(porch, 'east'), { x: 5950, y: 50 }, { x: 5950, y: 2400 })
  })

  it('leaves out a run whose supports meet or cross between two stations', () => {
    const porch = samplePorch({
      supports: {
        shape: 'square',
        columnWidth: OVERLAPPING_COLUMN_WIDTH_MM,
        maximumSpacing: OVERLAPPING_SPACING_MM,
        pierHeight: 0,
        pierWidth: OVERLAPPING_PIER_WIDTH_MM,
      },
    })
    const runs = runsOf(porch)

    expect(runs.length).toBeGreaterThan(0)
    runs.forEach((run) => {
      expect(lengthAlongEdge(porch, run)).toBeGreaterThan(LENGTH_TOLERANCE_MM)
    })
  })

  it('puts every run end and baluster center on the derived coordinate grid', () => {
    const points = runsOf(samplePorch()).flatMap((run) => [run.from, run.to, ...run.balusters])

    points.forEach((point) => {
      expectOnGrid(point.x)
      expectOnGrid(point.y)
    })
  })
})
