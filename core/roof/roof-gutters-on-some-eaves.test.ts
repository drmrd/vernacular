import { describe, expect, it } from 'vitest'
import type { Roof, RoofFace, RoofGeometry, RoofGutter } from '../index'
import {
  edgeIdsOf,
  endAt,
  expectFacing,
  expectLining,
  expectTroughFloor,
  geometryOf,
  HOUSE_GUTTER,
  hipRoofWithGutters,
  withoutGutter,
  type ExpectedEnd,
  type Heights,
} from './roof-gutter-samples-test-support'
import { isSamePointSet } from './roof-samples-test-support'

const SMALLER_GUTTER: RoofGutter = { ...HOUSE_GUTTER, width: 150, depth: 100 }
const WIDER_GUTTER: RoofGutter = { ...HOUSE_GUTTER, width: 300 }
const NARROW_OVERHANG_MM = 150
/** A depth difference under the 0.001 mm length tolerance. */
const DEPTH_ROUNDING_MM = 0.0002

const HOUSE_HEIGHTS: Heights = { floor: 2675, eaveLine: 2800, backTop: 2900 }
const SMALLER_HEIGHTS: Heights = { floor: 2700, eaveLine: 2800, backTop: 2875 }
const NARROW_HEIGHTS: Heights = { floor: 2800, eaveLine: 2925, backTop: 3000 }

const HALF_TURN = Math.SQRT1_2
const SOUTH_EASTWARD = { x: HALF_TURN, y: -HALF_TURN, z: 0 }
const SOUTH_WESTWARD = { x: -HALF_TURN, y: -HALF_TURN, z: 0 }
const NORTH_EASTWARD = { x: HALF_TURN, y: HALF_TURN, z: 0 }

/** The ends of the south trough on the south-west and south-east hips. */
const SOUTH_END_WEST: ExpectedEnd = {
  edgeId: 'south',
  eave: { x: -400, y: -400 },
  back: { x: -200, y: -200 },
  faces: SOUTH_EASTWARD,
}
const SOUTH_END_EAST: ExpectedEnd = {
  edgeId: 'south',
  eave: { x: 10400, y: -400 },
  back: { x: 10200, y: -200 },
  faces: SOUTH_WESTWARD,
}
/** The end of the east trough on the north-east hip. */
const EAST_END_NORTH: ExpectedEnd = {
  edgeId: 'east',
  eave: { x: 10400, y: 8400 },
  back: { x: 10200, y: 8200 },
  faces: SOUTH_EASTWARD,
}

function faceOn({ faces }: RoofGeometry, edgeId: string): RoofFace | undefined {
  return faces.find((face) => face.edgeId === edgeId)
}

function expectEnds(roof: Roof, expected: readonly [ExpectedEnd, Heights][]): void {
  const { ends } = geometryOf(roof).gutters
  expect(ends).toHaveLength(expected.length)
  for (const [end, heights] of expected) {
    expectFacing(endAt(ends, end, heights), end.faces)
  }
}

describe('a box gutter on the south eave of a hip roof alone', () => {
  const roof = () => hipRoofWithGutters({ south: HOUSE_GUTTER })

  it('builds the south floor and linings out to the hips, and nothing on the other eaves', () => {
    const { floors, sides } = geometryOf(roof()).gutters

    expect(edgeIdsOf(floors)).toEqual(['south'])
    expect(edgeIdsOf(sides)).toEqual(['south', 'south'])
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: HOUSE_HEIGHTS.floor,
      corners: [
        { x: -400, y: -400 },
        { x: 10400, y: -400 },
        { x: 10200, y: -200 },
        { x: -200, y: -200 },
      ],
    })
    expectLining(sides, 'gutter-some', {
      edgeId: 'south',
      kind: 'front',
      from: { x: 10400, y: -400 },
      to: { x: -400, y: -400 },
      bottom: HOUSE_HEIGHTS.floor,
      top: HOUSE_HEIGHTS.eaveLine,
    })
    expectLining(sides, 'gutter-some', {
      edgeId: 'south',
      kind: 'back',
      from: { x: -200, y: -200 },
      to: { x: 10200, y: -200 },
      bottom: HOUSE_HEIGHTS.floor,
      top: HOUSE_HEIGHTS.backTop,
    })
  })

  it('closes the trough with an end face on each hip, facing back along the trough', () => {
    expectEnds(roof(), [
      [SOUTH_END_WEST, HOUSE_HEIGHTS],
      [SOUTH_END_EAST, HOUSE_HEIGHTS],
    ])
    expect(geometryOf(roof()).gutters.ends.some((end) => end.atRake)).toBe(false)
  })

  it('cuts the south face only, and leaves the trim as it is', () => {
    const cut = geometryOf(roof())
    const bare = geometryOf(withoutGutter(roof()))

    const south = faceOn(cut, 'south')
    expect(
      isSamePointSet(south?.corners ?? [], [
        { x: -200, y: -200, height: 2900 },
        { x: 10200, y: -200, height: 2900 },
        { x: 6000, y: 4000, height: 5000 },
        { x: 4000, y: 4000, height: 5000 },
      ]),
      JSON.stringify(south?.corners),
    ).toBe(true)
    for (const edgeId of ['east', 'north', 'west']) {
      expect(faceOn(cut, edgeId)).toEqual(faceOn(bare, edgeId))
    }
    expect(cut.soffits).toEqual(bare.soffits)
    expect(cut.fascias).toEqual(bare.fascias)
    expect(cut.eaveEnds).toEqual(bare.eaveEnds)
  })
})

describe('box gutters on two eaves that share a hip', () => {
  it('leaves an open miter where the two troughs are the same size', () => {
    const roof = hipRoofWithGutters({ south: HOUSE_GUTTER, east: HOUSE_GUTTER })

    const { floors, sides } = geometryOf(roof).gutters

    expect(edgeIdsOf(floors)).toEqual(['east', 'south'])
    expect(edgeIdsOf(sides)).toEqual(['east', 'east', 'south', 'south'])
    expectEnds(roof, [
      [SOUTH_END_WEST, HOUSE_HEIGHTS],
      [EAST_END_NORTH, HOUSE_HEIGHTS],
    ])
  })

  it('leaves an open miter where the two depths differ only by rounding', () => {
    const roof = hipRoofWithGutters({
      south: HOUSE_GUTTER,
      east: { ...HOUSE_GUTTER, depth: HOUSE_GUTTER.depth + DEPTH_ROUNDING_MM },
    })

    expectEnds(roof, [
      [SOUTH_END_WEST, HOUSE_HEIGHTS],
      [EAST_END_NORTH, HOUSE_HEIGHTS],
    ])
  })

  it('closes both troughs on the shared hip, back to back, where the sizes differ', () => {
    const roof = hipRoofWithGutters({ south: HOUSE_GUTTER, east: SMALLER_GUTTER })

    expectEnds(roof, [
      [SOUTH_END_WEST, HOUSE_HEIGHTS],
      [SOUTH_END_EAST, HOUSE_HEIGHTS],
      [
        {
          edgeId: 'east',
          eave: { x: 10400, y: -400 },
          back: { x: 10250, y: -250 },
          faces: NORTH_EASTWARD,
        },
        SMALLER_HEIGHTS,
      ],
      [{ ...EAST_END_NORTH, back: { x: 10250, y: 8250 } }, SMALLER_HEIGHTS],
    ])
  })

  it('leaves an open miter where the eave narrows two widths to the same trough', () => {
    const roof = hipRoofWithGutters(
      { south: HOUSE_GUTTER, east: WIDER_GUTTER },
      { overhang: NARROW_OVERHANG_MM },
    )

    expectEnds(roof, [
      [{ ...SOUTH_END_WEST, eave: { x: -150, y: -150 }, back: { x: 0, y: 0 } }, NARROW_HEIGHTS],
      [
        { ...EAST_END_NORTH, eave: { x: 10150, y: 8150 }, back: { x: 10000, y: 8000 } },
        NARROW_HEIGHTS,
      ],
    ])
  })
})
