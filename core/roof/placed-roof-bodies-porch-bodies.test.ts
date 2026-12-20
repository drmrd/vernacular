import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import {
  entryBayPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { mainRoof, oneStory, sampleFloor } from './joined-roof-samples-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
import { roofSurfaceHeightAt } from './roof-surface-height'

const WEST_ARM_POINT: Point = { x: -1000, y: 3000 }
const SOUTH_ARM_POINT: Point = { x: 3000, y: -1000 }
/** The plate at 2400, less 300 * 0.25 at the eave, plus 0.25 over the 1300 mm run from the eave. */
const HEIGHT_OVER_ARM_MM = 2650

function porchBodiesOf(porch: Porch): PlacedRoofBody[] {
  return placedRoofBodies(oneStory([mainRoof()], [porch])).filter(({ source }) => source === porch)
}

function cornersOf(roof: { outline: { start: Point }[] }): string[] {
  return roof.outline.map(({ start }) => `${start.x},${start.y}`).sort()
}

function withoutPlateHeight(porch: Porch): Porch {
  const wallHeight = { ...porch }
  delete wallHeight.plateHeight
  return wallHeight
}

describe('the roof bodies of a porch with inside corners', () => {
  it('places one body for each maximal rectangle of a wrap-around porch, after the roofs', () => {
    const porch = wrapAroundPorch()

    const placed = placedRoofBodies(oneStory([mainRoof()], [porch]))

    expect(placed).toHaveLength(3)
    const [house, first, second] = placed
    expect(house?.body.roof.id).toBe(mainRoof().id)
    expect([first?.source, second?.source]).toStrictEqual([porch, porch])
    expect([first?.body.roof.id, second?.body.roof.id]).toStrictEqual([porch.id, porch.id])
    expect(second!.order).toBe(first!.order + 1)
  })

  it('places the bodies of the porch in the order porchRoofBodies lists them', () => {
    const porch = wrapAroundPorch()

    const placed = porchBodiesOf(porch)

    expect(placed.map(({ body }) => cornersOf(body.roof))).toStrictEqual(
      porchRoofBodies(porch).map(cornersOf),
    )
  })

  it('places three bodies for a porch around three sides', () => {
    expect(porchBodiesOf(threeSidedPorch())).toHaveLength(3)
  })

  it('places no run-on for the two bodies of a porch with an entry bay', () => {
    const porch = withoutPlateHeight(entryBayPorch())

    const placed = porchBodiesOf(porch)

    expect(placed).toHaveLength(2)
    for (const { body } of placed) {
      const { outline } = body.roof
      outline.forEach((edge, index) => {
        if (edge.kind !== 'abutting') return
        expect(edge.start.y).toBe(0)
        expect(outline[(index + 1) % outline.length]?.start.y).toBe(0)
      })
      expect(outline.some((edge) => edge.kind === 'abutting')).toBe(true)
      expect(Math.max(...outline.map((edge) => edge.start.y))).toBe(0)
    }
  })
})

describe('the height of the roof over a wrap-around porch', () => {
  const project = { floors: [sampleFloor('ground', 0, { porches: [wrapAroundPorch()] })] }

  it.each([
    ['the west arm', WEST_ARM_POINT],
    ['the south arm', SOUTH_ARM_POINT],
  ])('is the height of its slope over %s', (_name, point) => {
    expect(roofSurfaceHeightAt(project, point)).toBeCloseTo(HEIGHT_OVER_ARM_MM, 6)
  })
})

/**
 * The T of the samples: the house stands west of x = 3000 and north of y = 0, and the front arm,
 * 2000 deep, runs on past the side arm to x = 8000. With a plate at 2400 and a pitch of 0.25, the
 * front slope rises 0.25 for each mm from y = -2000, the slope of the open back falls from 2400 at
 * y = 0, and the side arm's east slope rises from x = 5000. The roof is the highest of the slopes
 * over each point, so the roof over the part of the front arm past the side arm sheds to the back.
 */
describe('the roof over a porch whose front arm runs on past its side arm', () => {
  const project = { floors: [sampleFloor('ground', 0, { porches: [teePorch(8000)] })] }

  it('places three bodies, the lean-to piece along the wall, the open piece, and the side arm', () => {
    expect(placedRoofBodies(project)).toHaveLength(3)
  })

  it.each([
    ['over the lean-to piece', { x: 1500, y: -1000 }, 2650],
    ['in the corner block, on the east slope of the side arm', { x: 3500, y: -250 }, 2775],
    [
      'in the corner block, on the east slope of the side arm, further east',
      { x: 4000, y: -500 },
      2650,
    ],
    ['in the corner block, on the valley from the inside corner', { x: 4500, y: -500 }, 2525],
    ['in the corner block, on the back slope', { x: 4800, y: -500 }, 2525],
    ['over the open piece, at its back slope', { x: 6000, y: -500 }, 2525],
    ['over the open piece, at its ridge', { x: 6000, y: -1000 }, 2650],
    ['over the open piece, just inside the back wall line', { x: 6000, y: -1 }, 2400.25],
    ['over the mouth of the side arm, north of the line', { x: 4000, y: 1 }, 2650],
    ['over the mouth of the side arm, south of the line', { x: 4000, y: -1 }, 2650],
  ])('is the height of the highest slope %s', (_where, point, height) => {
    expect(roofSurfaceHeightAt(project, point)).toBeCloseTo(height, 6)
  })
})
