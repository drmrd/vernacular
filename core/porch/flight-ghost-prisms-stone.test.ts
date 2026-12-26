import { describe, expect, it } from 'vitest'
import { flightBlocks } from '../index'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import type { GhostPrism } from '../scene/placement-ghost'
import {
  candidateFlight,
  flightCandidate,
  type FlightAim,
  type FlightCandidate,
} from './flight-candidate'
import { flightGhostPrisms } from './flight-ghost-prisms'
import { defined } from './new-flight-preview-test-support'
import type { PorchContext } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'
import type { PorchTread } from './porch-steps'

const SNAP_RADIUS_MM = 60
const NEAR_THE_EAST_SIDE: Point = { x: 6030, y: 1200 }
const BEYOND_THE_EAST_SIDE: Point = { x: 8000, y: 3000 }
const LIFT_MM = 300
const FLOOR_ELEVATION_MM = 3000
const RAISED_CONTEXT: PorchContext = {
  floor: { ...SAMPLE_PORCH_CONTEXT.floor, elevation: FLOOR_ELEVATION_MM },
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation + FLOOR_ELEVATION_MM,
}
const DECK_ONE_RISER_HIGH_DROP_MM = 1100
/** A slab and a base for each of the three treads of the sample flight. */
const STONE_BLOCK_COUNT = 6
const PRECISION = 3

function emptyPorch(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ steps: [], deckMaterial: 'stone', ...overrides })
}

function candidateAt(
  porch: Porch,
  point: Point,
  options: { lift?: number; context?: PorchContext } = {},
): FlightCandidate {
  const { lift = 0, context = SAMPLE_PORCH_CONTEXT } = options
  const aim: FlightAim = { point, snapRadiusMm: SNAP_RADIUS_MM, lift }
  return defined(flightCandidate(porch, aim, context), 'a flight candidate')
}

/** The blocks of the candidate's own flight, as the prisms a floor at `elevation` should show. */
function blockPrisms(candidate: FlightCandidate, elevation: number): GhostPrism[] {
  return flightBlocks(candidateFlight(candidate).derived).map(({ footprint, bottom, top }) => ({
    footprint,
    bottom: bottom + elevation,
    top: top + elevation,
  }))
}

function movedBy(points: readonly Point[], offset: Point): Point[] {
  return points.map((point) => ({
    x: expect.closeTo(point.x + offset.x, PRECISION),
    y: expect.closeTo(point.y + offset.y, PRECISION),
  }))
}

/** How far the second list of points starts from the first. */
function offsetBetween(from: readonly Point[] = [], to: readonly Point[] = []): Point {
  const start = defined(from[0], 'a first point')
  const end = defined(to[0], 'a moved point')
  return { x: end.x - start.x, y: end.y - start.y }
}

function treadMovedBy({ corners, slab }: PorchTread, offset: Point) {
  const laid = defined(slab, 'a slab on the tread')
  return {
    corners: movedBy(corners, offset),
    slab: { corners: movedBy(laid.corners, offset), base: movedBy(laid.base, offset) },
  }
}

describe('the prisms of the 3D ghost of a candidate flight of stone porch steps', () => {
  it('gives one prism for the slab and one for the base of each tread of a snapped flight', () => {
    const candidate = candidateAt(emptyPorch(), NEAR_THE_EAST_SIDE, { context: RAISED_CONTEXT })

    const prisms = flightGhostPrisms(candidate, RAISED_CONTEXT)

    expect(candidate.kind).toBe('snapped')
    expect(prisms).toHaveLength(STONE_BLOCK_COUNT)
    expect(prisms).toEqual(blockPrisms(candidate, FLOOR_ELEVATION_MM))
  })

  it('stands as high above the sea as the floor is, over the same footprints', () => {
    const porch = emptyPorch()
    const low = flightGhostPrisms(candidateAt(porch, NEAR_THE_EAST_SIDE), SAMPLE_PORCH_CONTEXT)

    const candidate = candidateAt(porch, NEAR_THE_EAST_SIDE, { context: RAISED_CONTEXT })
    const high = flightGhostPrisms(candidate, RAISED_CONTEXT)

    expect(high).toHaveLength(STONE_BLOCK_COUNT)
    expect(high).toEqual(
      low.map(({ footprint, bottom, top }) => ({
        footprint,
        bottom: bottom + FLOOR_ELEVATION_MM,
        top: top + FLOOR_ELEVATION_MM,
      })),
    )
  })

  it('moves every block of a floating flight by one offset and raises it by the lift', () => {
    const porch = emptyPorch()
    const snapped = flightGhostPrisms(candidateAt(porch, NEAR_THE_EAST_SIDE), SAMPLE_PORCH_CONTEXT)

    const candidate = candidateAt(porch, BEYOND_THE_EAST_SIDE, { lift: LIFT_MM })
    const floating = flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)

    expect(candidate.kind).toBe('floating')
    expect(floating).toHaveLength(STONE_BLOCK_COUNT)
    const offset = offsetBetween(snapped[0]?.footprint, floating[0]?.footprint)
    expect(offset.x).toBeGreaterThan(SNAP_RADIUS_MM)
    expect(offset.y).toBeGreaterThan(SNAP_RADIUS_MM)
    expect(floating).toEqual(
      snapped.map(({ footprint, bottom, top }) => ({
        footprint: movedBy(footprint, offset),
        bottom: bottom + LIFT_MM,
        top: top + LIFT_MM,
      })),
    )
  })

  it('carries the slabs and bases of a floating flight along with its treads', () => {
    const porch = emptyPorch()
    const snapped = candidateFlight(candidateAt(porch, NEAR_THE_EAST_SIDE)).derived.treads

    const candidate = candidateAt(porch, BEYOND_THE_EAST_SIDE, { lift: LIFT_MM })
    const floating = candidateFlight(candidate).derived.treads

    expect(candidate.kind).toBe('floating')
    const offset = offsetBetween(snapped[0]?.corners, floating[0]?.corners)
    expect(offset.x).toBeGreaterThan(SNAP_RADIUS_MM)
    expect(offset.y).toBeGreaterThan(SNAP_RADIUS_MM)
    expect(floating).toMatchObject(snapped.map((tread) => treadMovedBy(tread, offset)))
  })

  it('is the same thin plate as for a wood flight when the flight has no tread', () => {
    const plateFor = (deckMaterial: 'wood' | 'stone') => {
      const porch = emptyPorch({ deckDrop: DECK_ONE_RISER_HIGH_DROP_MM, deckMaterial })
      return flightGhostPrisms(candidateAt(porch, NEAR_THE_EAST_SIDE), SAMPLE_PORCH_CONTEXT)
    }

    const plates = plateFor('stone')

    expect(plates).toHaveLength(1)
    expect(plates).toEqual(plateFor('wood'))
  })
})
