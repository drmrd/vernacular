import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { gableEndWalls, type GableEndWall, type GableWallPiece } from './gable-end-walls'
import { eavePlanes, lowestEavePlaneHeightAt, roofBody, type RoofBody } from './roof-body'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
  roofArbitrary,
  SLOW_PROPERTY_TIMEOUT_MS,
} from './roof-arbitraries-test-support'
import {
  GABLE_KINDS,
  SAMPLE_PLATE_HEIGHT_MM,
  SHED_KINDS,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'
import type { Roof, RoofEdgeKind } from '../model/roof'

const FLOOR = { defaultCeilingHeight: 2438 }
const RUNS = 200
const NEAR_STRAIGHT_RUNS = 3000
const MULTI_BEND_RUNS = 1500
const CONVEX_SEED = 20261206
const BENT_EAVE_SEED = 20261205
const MAX_PITCH = 5
/** A break skipped within the length tolerance leaves a height gap of up to twice the pitch times it, plus a tie within it. */
const HEIGHT_TOLERANCE_MM = LENGTH_TOLERANCE_MM * (2 * MAX_PITCH + 1)
/** A break clamped to the probe distance can fall short of the tolerance by float error, never by more than this. */
const ROUNDING_SLACK_MM = 1e-9
const SAMPLE_FRACTIONS = [0, 0.25, 0.5, 0.75, 1]

type PieceSpec = [fromMm: number, toMm: number, topAtFrom: number, topAtTo: number]

function wallsOf(roof: Roof): GableEndWall[] {
  return gableEndWalls(roofBody(roof, FLOOR))
}

function wallOn(walls: readonly GableEndWall[], edgeId: string): GableEndWall {
  const wall = walls.find((candidate) => candidate.edgeId === edgeId)
  if (wall === undefined) throw new Error(`no gable-end wall on edge ${edgeId}`)
  return wall
}

function expectPieces(wall: GableEndWall, bottom: number, expected: readonly PieceSpec[]): void {
  expect(wall.pieces).toHaveLength(expected.length)
  for (const [index, [fromMm, toMm, topAtFrom, topAtTo]] of expected.entries()) {
    const piece = wall.pieces[index]
    expect(piece?.fromMm).toBeCloseTo(fromMm)
    expect(piece?.toMm).toBeCloseTo(toMm)
    expect(piece?.topAtFrom).toBeCloseTo(topAtFrom)
    expect(piece?.topAtTo).toBeCloseTo(topAtTo)
    expect(piece?.bottomAtFrom).toBeCloseTo(bottom)
    expect(piece?.bottomAtTo).toBeCloseTo(bottom)
  }
}

/** The linear top of a piece at a distance along the wall, which must lie within the piece. */
function topAt(piece: GableWallPiece, distanceMm: number): number {
  const fraction = (distanceMm - piece.fromMm) / (piece.toMm - piece.fromMm)
  return piece.topAtFrom + (piece.topAtTo - piece.topAtFrom) * fraction
}

function lowestEaveHeightAlong(body: RoofBody, wall: GableEndWall, distanceMm: number): number {
  const length = Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y)
  const point = {
    x: wall.from.x + ((wall.to.x - wall.from.x) * distanceMm) / length,
    y: wall.from.y + ((wall.to.y - wall.from.y) * distanceMm) / length,
  }
  return lowestEavePlaneHeightAt(body, eavePlanes(body.roof), point)
}

function expectTopsFollowLowestEavePlane(body: RoofBody, wall: GableEndWall): void {
  for (const piece of wall.pieces) {
    for (const fraction of SAMPLE_FRACTIONS) {
      const distanceMm = piece.fromMm + (piece.toMm - piece.fromMm) * fraction
      expect(
        Math.abs(topAt(piece, distanceMm) - lowestEaveHeightAlong(body, wall, distanceMm)),
      ).toBeLessThanOrEqual(HEIGHT_TOLERANCE_MM)
    }
  }
}

function expectPiecesTileTheEdge(wall: GableEndWall): void {
  const length = Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y)
  const [first] = wall.pieces
  const last = wall.pieces[wall.pieces.length - 1]
  expect(first?.fromMm).toBe(0)
  expect(last?.toMm).toBeCloseTo(length, 6)
  for (const [index, piece] of wall.pieces.entries()) {
    if (index > 0) expect(piece.fromMm).toBe(wall.pieces[index - 1]?.toMm)
    expect(piece.toMm - piece.fromMm).toBeGreaterThanOrEqual(
      LENGTH_TOLERANCE_MM - ROUNDING_SLACK_MM,
    )
  }
}

function expectGableEndWallsWellFormed(roof: Roof): void {
  const body = roofBody(roof, FLOOR)
  for (const wall of gableEndWalls(body)) {
    expectPiecesTileTheEdge(wall)
    expectTopsFollowLowestEavePlane(body, wall)
    for (const piece of wall.pieces) {
      expect(piece.topAtFrom).toBeGreaterThanOrEqual(piece.bottomAtFrom - LENGTH_TOLERANCE_MM)
      expect(piece.topAtTo).toBeGreaterThanOrEqual(piece.bottomAtTo - LENGTH_TOLERANCE_MM)
    }
  }
}

function gableSouthRectangle(width: number, height: number, westKind: RoofEdgeKind = 'eave') {
  const roof = sampleRoof(
    {},
    {
      pitch: 1.5,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'gable' },
        { id: 'east', start: { x: width, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: width, y: height }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: height }, kind: westKind },
      ],
    },
  )
  const body = roofBody(roof, FLOOR)
  return { body, south: wallOn(gableEndWalls(body), 'south') }
}

describe('gableEndWalls', () => {
  it('gives a gable roof one wall on each of its east and west edges', () => {
    const walls = wallsOf(sampleRoof(GABLE_KINDS))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'west'])
    expect(walls.every((wall) => wall.roofId === 'roof-sample')).toBe(true)
  })

  it('rises a gable-end wall to the ridge in two pieces above the plate height', () => {
    const east = wallOn(wallsOf(sampleRoof(GABLE_KINDS)), 'east')

    expect(east.from).toEqual({ x: 10000, y: 0 })
    expect(east.to).toEqual({ x: 10000, y: 6000 })
    expectPieces(east, SAMPLE_PLATE_HEIGHT_MM, [
      [0, 3000, 2700, 4200],
      [3000, 6000, 4200, 2700],
    ])
  })

  it('gives a shed roof a wall on each of its three gable edges, each in one piece', () => {
    const walls = wallsOf(sampleRoof(SHED_KINDS))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'north', 'west'])
    expectPieces(wallOn(walls, 'east'), SAMPLE_PLATE_HEIGHT_MM, [[0, 6000, 2700, 5700]])
    expectPieces(wallOn(walls, 'north'), SAMPLE_PLATE_HEIGHT_MM, [[0, 10000, 5700, 5700]])
    expectPieces(wallOn(walls, 'west'), SAMPLE_PLATE_HEIGHT_MM, [[0, 6000, 5700, 2700]])
  })

  it('gives a hip roof no wall', () => {
    expect(wallsOf(sampleRoof())).toEqual([])
  })

  it('gives an abutting edge no wall', () => {
    const walls = wallsOf(sampleRoof({ ...SHED_KINDS, north: 'abutting' }))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'west'])
  })

  it('starts the walls of a roof with no stored plate height at the floor ceiling height', () => {
    const walls = wallsOf(sampleRoofWithoutPlateHeight(GABLE_KINDS))

    expect(walls).toHaveLength(2)
    for (const wall of walls) {
      for (const piece of wall.pieces) {
        expect(piece.bottomAtFrom).toBeCloseTo(2438)
        expect(piece.bottomAtTo).toBeCloseTo(2438)
      }
    }
  })

  it('keeps the top on the lowest eave plane when the roof is a hair narrower than a whole millimeter', () => {
    const { body, south } = gableSouthRectangle(10000, 5000 - 0.0004)

    expectTopsFollowLowestEavePlane(body, south)
    expect(south.pieces.at(-1)?.topAtTo).toBeCloseTo(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('keeps the top on the lowest eave plane when two eave lines cross one tolerance past a break', () => {
    const { body, south } = gableSouthRectangle(7000, 3499.9995)

    expectPiecesTileTheEdge(south)
    expectTopsFollowLowestEavePlane(body, south)
    expect(south.pieces.at(-1)?.topAtTo).toBeCloseTo(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('adds no piece when two eave lines cross within the tolerance of the edge end', () => {
    const { body, south } = gableSouthRectangle(10000, 0.0005, 'gable')

    expectPiecesTileTheEdge(south)
    expect(south.pieces).toHaveLength(1)
    expect(south.pieces[0]?.topAtTo).toBeCloseTo(south.pieces[0]?.topAtFrom ?? Number.NaN)
    expectTopsFollowLowestEavePlane(body, south)
  })

  it('takes the lowest eave plane just after a break, where the crossing lines part ways', () => {
    const { south } = gableSouthRectangle(10000, 8000)

    expectPieces(south, SAMPLE_PLATE_HEIGHT_MM, [
      [0, 5000, 2700, 10200],
      [5000, 10000, 10200, 2700],
    ])
  })
})

describe.each([
  { label: 'convex roofs', arbitrary: roofArbitrary, runs: RUNS, seed: CONVEX_SEED },
  {
    label: 'roofs with a near-straight corner between two eaves',
    arbitrary: nearStraightEaveRoofArbitrary,
    runs: NEAR_STRAIGHT_RUNS,
    seed: BENT_EAVE_SEED,
  },
  {
    label: 'roofs with several near-straight corners along the eaves',
    arbitrary: multiBentEaveRoofArbitrary,
    runs: MULTI_BEND_RUNS,
    seed: BENT_EAVE_SEED,
  },
])('gableEndWalls over $label', ({ arbitrary, runs, seed }) => {
  it(
    'covers each gable edge in pieces that follow the lowest eave plane',
    () => {
      fc.assert(fc.property(arbitrary, expectGableEndWallsWellFormed), { numRuns: runs, seed })
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
