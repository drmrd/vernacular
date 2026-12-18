import { describe, expect, it } from 'vitest'
import { createPorch } from '../porch/create-porch'
import { porchRoof } from '../porch/porch-roof'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { runOnAbuttingEdge } from './abutting-edge-run-on'
import {
  joinedSamplePorch,
  mainRoof,
  roofOfCorners,
  SAMPLE_CEILING_HEIGHT_MM,
  sampleFloor,
} from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'

const FLOOR = sampleFloor('ground', 0)
const FAR_HOUSE_LEFT_MM = 30000
const FAR_HOUSE_RIGHT_MM = 40000
const FAR_HOUSE_DEPTH_MM = 4000

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

function porchBody(overrides: Partial<Porch> = {}): RoofBody {
  return bodyOf(
    porchRoof(joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM, ...overrides })),
  )
}

function startsOf(roof: Roof): Point[] {
  return roof.outline.map((edge) => edge.start)
}

function farRoof(): Roof {
  const corners: Point[] = [
    { x: FAR_HOUSE_LEFT_MM, y: 0 },
    { x: FAR_HOUSE_RIGHT_MM, y: 0 },
    { x: FAR_HOUSE_RIGHT_MM, y: FAR_HOUSE_DEPTH_MM },
    { x: FAR_HOUSE_LEFT_MM, y: FAR_HOUSE_DEPTH_MM },
  ]
  return roofOfCorners(
    'roof-far',
    corners.map((point) => ({ point, kind: 'eave' as const })),
  )
}

function eaveCorners(...points: Point[]): { point: Point; kind: 'eave' }[] {
  return points.map((point) => ({ point, kind: 'eave' as const }))
}

function porchRunTo(northY: number): Point[] {
  return [
    { x: 2000, y: -2000 },
    { x: 8000, y: -2000 },
    { x: 8000, y: northY },
    { x: 2000, y: northY },
  ]
}

describe('runOnAbuttingEdge', () => {
  const house = bodyOf(mainRoof())

  it('moves the abutting north edge of a porch at the wall height to y = 1500', () => {
    const body = porchBody()

    const roof = runOnAbuttingEdge(body, [house])

    expect(startsOf(roof)).toEqual(porchRunTo(1500))
    expect(roof.outline.map((edge) => [edge.id, edge.kind])).toEqual(
      body.roof.outline.map((edge) => [edge.id, edge.kind]),
    )
  })

  it('returns the same roof for a porch under the main eave', () => {
    const body = porchBody({ plateHeight: 2150 })

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for a porch whose ridge stands above the house ridge', () => {
    const body = porchBody({ roof: { pitch: 0.6, overhang: 300 } })

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('moves the abutting north edge of a porch as steep as the house to the house ridge at y = 3000', () => {
    const body = porchBody({ roof: { pitch: 0.5, overhang: 300 } })

    expect(startsOf(runOnAbuttingEdge(body, [house]))).toEqual(porchRunTo(3000))
  })

  it('returns the same roof for a porch that reaches past the corner of the house', () => {
    const porch = createPorch({
      id: 'porch-corner',
      edges: [
        { id: 'south', start: { x: -1000, y: -2000 } },
        { id: 'east', start: { x: 3000, y: -2000 } },
        { id: 'north', start: { x: 3000, y: 0 }, kind: 'attached' },
        { id: 'west', start: { x: -1000, y: 0 } },
      ],
      deckDrop: 450,
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.25, overhang: 300 },
    })
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for a porch with two abutting edges', () => {
    const sample = joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })
    const porch = {
      ...sample,
      outline: sample.outline.map((edge) =>
        edge.id === 'east' ? { ...edge, roofEdge: 'abutting' as const } : edge,
      ),
    }
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof with no roof on the floor', () => {
    const body = porchBody()

    expect(runOnAbuttingEdge(body, [])).toBe(body.roof)
  })

  it('runs on into the roof that it stands above when the floor has two', () => {
    const body = porchBody()

    expect(startsOf(runOnAbuttingEdge(body, [bodyOf(farRoof()), house]))).toEqual(porchRunTo(1500))
  })
})

describe('runOnAbuttingEdge refusals', () => {
  const house = bodyOf(mainRoof())

  it('refuses only because the band leaves the house outline when the run-on stops short of the far side', () => {
    // Gable ends leave no side planes, so the porch (x -1000 to 3000) stands above only the
    // south plane: y <= min(2000, 500 + x / 2, 1500 - x / 2), at most 1000 at x = 1000.
    const gableHouse = roofOfCorners('roof-gable-house', [
      { point: { x: 0, y: 0 }, kind: 'eave' },
      { point: { x: 10000, y: 0 }, kind: 'gable' },
      { point: { x: 10000, y: 6000 }, kind: 'eave' },
      { point: { x: 0, y: 6000 }, kind: 'gable' },
    ])
    const porch = createPorch({
      id: 'porch-past-corner',
      edges: [
        { id: 'south', start: { x: -1000, y: -2000 } },
        { id: 'east', start: { x: 3000, y: -2000 } },
        { id: 'north', start: { x: 3000, y: 0 }, kind: 'attached' },
        { id: 'west', start: { x: -1000, y: 0 } },
      ],
      deckDrop: 450,
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.25, overhang: 300 },
    })
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [bodyOf(gableHouse)])).toBe(body.roof)
  })

  it('refuses only because the run-on reaches the far side when the band stays inside the outline', () => {
    // No overhang: the footprint is the outline, 0 to 6000. The pitch 0.6 porch apex (x = 5000)
    // stands above the south plane to y = 1.2 * 3000 = 3600 and above the north plane from
    // y = 2400, so the run-on is 6000, the far side.
    const bareHouse = roofOfCorners(
      'roof-bare-house',
      eaveCorners({ x: 0, y: 0 }, { x: 10000, y: 0 }, { x: 10000, y: 6000 }, { x: 0, y: 6000 }),
      0,
    )
    const body = porchBody({ roof: { pitch: 0.6, overhang: 300 } })

    expect(runOnAbuttingEdge(body, [bodyOf(bareHouse)])).toBe(body.roof)
  })

  it('returns the same roof for a porch with no abutting edge', () => {
    const sample = joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })
    const freestanding = {
      ...sample,
      outline: sample.outline.map((edge) => ({ ...edge, roofEdge: 'eave' as const })),
    }
    const body = bodyOf(porchRoof(freestanding))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for two abutting edges when the first would run on by itself', () => {
    // North runs on alone (south plane limit y <= 2000); the second abutting edge refuses it.
    const sample = joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })
    const porch = {
      ...sample,
      outline: sample.outline.map((edge) =>
        edge.id === 'west' ? { ...edge, roofEdge: 'abutting' as const } : edge,
      ),
    }
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for a run-on shorter than the length tolerance', () => {
    // Plate 2200 + t / 8: the south plane stands above the house to y = 4 * (plate - 2200) = t / 2.
    const body = porchBody({ plateHeight: 2200 + LENGTH_TOLERANCE_MM / 8 })

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('runs on a distance a few times the length tolerance', () => {
    // Plate 2200 + 1.5t: y = 4 * (plate - 2200) = 6t.
    const body = porchBody({ plateHeight: 2200 + 1.5 * LENGTH_TOLERANCE_MM })

    const [, , north] = startsOf(runOnAbuttingEdge(body, [house]))

    expect(north?.y).toBeCloseTo(6 * LENGTH_TOLERANCE_MM, 6)
  })
})

describe('runOnAbuttingEdge with several roofs on the floor', () => {
  const house = bodyOf(mainRoof())
  // The south wall at y = -400 lifts the south plane to 2900 + y / 2: the apex stands above it
  // to y = 2 * (3450 - 2900) = 1100, short of the house's 1500.
  const lowerRoof = bodyOf(
    roofOfCorners(
      'roof-lower',
      eaveCorners(
        { x: 0, y: -400 },
        { x: 10000, y: -400 },
        { x: 10000, y: 5600 },
        { x: 0, y: 5600 },
      ),
    ),
  )

  it('takes the larger run-on whichever roof comes first', () => {
    const body = porchBody()

    expect(startsOf(runOnAbuttingEdge(body, [house, lowerRoof]))).toEqual(porchRunTo(1500))
    expect(startsOf(runOnAbuttingEdge(body, [lowerRoof, house]))).toEqual(porchRunTo(1500))
  })

  it('does not depend on the order of the roofs when two give the same run-on', () => {
    // A shed (south eave only) over y 0 to 1200 has the house's south plane and a footprint that
    // ends at 1200 + 300 = 1500, so it also runs on 1500 but would reach its far side.
    const shed = bodyOf(
      roofOfCorners('roof-shed', [
        { point: { x: 0, y: 0 }, kind: 'eave' },
        { point: { x: 10000, y: 0 }, kind: 'gable' },
        { point: { x: 10000, y: 1200 }, kind: 'gable' },
        { point: { x: 0, y: 1200 }, kind: 'gable' },
      ]),
    )
    const body = porchBody()

    expect(startsOf(runOnAbuttingEdge(body, [house, shed]))).toEqual(porchRunTo(1500))
    expect(startsOf(runOnAbuttingEdge(body, [shed, house]))).toEqual(porchRunTo(1500))
  })

  it('takes the longer run-on over a shorter one whose far side lies farther away', () => {
    // The same south wall at y = -400 gives a run-on of 1100, short of the house's 1500 by more
    // than the tolerance; the north wall at y = 9600 puts its far side beyond the house's.
    const deeperRoof = bodyOf(
      roofOfCorners(
        'roof-deeper',
        eaveCorners(
          { x: 0, y: -400 },
          { x: 10000, y: -400 },
          { x: 10000, y: 9600 },
          { x: 0, y: 9600 },
        ),
      ),
    )
    const body = porchBody()

    expect(startsOf(runOnAbuttingEdge(body, [house, deeperRoof]))).toEqual(porchRunTo(1500))
    expect(startsOf(runOnAbuttingEdge(body, [deeperRoof, house]))).toEqual(porchRunTo(1500))
  })
})
