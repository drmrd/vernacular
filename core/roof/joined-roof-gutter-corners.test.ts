// The inside corners of the guttered hip and wing of `joined-roof-gutters-test-support`, with the
// roofs stored in the other order and with troughs of two sizes.
import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import {
  expectSplitAlongTheValleys,
  GUTTERED_PAIR,
  gutteredOnEveryEave,
  isCoveredBy,
  joinedGeometryOf,
  MAIN,
  MAIN_VALLEY_ENDS,
  NORTHWARD,
  ON_THE_MAIN_SIDE,
  TROUGH_HEIGHTS,
  WING,
} from './joined-roof-gutters-test-support'
import { crossGableRoof, mainRoof, oneStory, placedOf } from './joined-roof-samples-test-support'
import type { RoofGeometry } from './roof-geometry'
import {
  endAt,
  expectFacing,
  type ExpectedEnd,
  type Heights,
} from './roof-gutter-samples-test-support'
import { hasCornerAt } from './visible-roof-faces-test-support'

const NARROW_HEIGHTS: Heights = { floor: 2400, eaveLine: 2500, backTop: 2575 }

const NARROW_VALLEY_ENDS: ExpectedEnd[] = [
  {
    edgeId: 'west',
    eave: { x: 2600, y: -400 },
    back: { x: 2750, y: -250 },
    faces: { x: Math.SQRT1_2, y: -Math.SQRT1_2, z: 0 },
  },
  {
    edgeId: 'east',
    eave: { x: 7400, y: -400 },
    back: { x: 7250, y: -250 },
    faces: { x: -Math.SQRT1_2, y: -Math.SQRT1_2, z: 0 },
  },
]
const NARROW_GABLE_ENDS: ExpectedEnd[] = [
  { edgeId: 'west', eave: { x: 2600, y: -1300 }, back: { x: 2750, y: -1300 }, faces: NORTHWARD },
  { edgeId: 'east', eave: { x: 7400, y: -1300 }, back: { x: 7250, y: -1300 }, faces: NORTHWARD },
]

function expectEnds({ gutters }: RoofGeometry, expected: ExpectedEnd[], heights: Heights): void {
  for (const end of expected) expectFacing(endAt(gutters.ends, end, heights), end.faces)
}

/** The gutter parts of a roof, in an order that does not depend on how they were derived. */
function partsAsSets({ gutters }: RoofGeometry) {
  const sorted = <T>(parts: readonly T[]) =>
    [...parts].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  const { floors, sides, ends } = gutters
  return { floors: sorted(floors), sides: sorted(sides), ends: sorted(ends) }
}

describe('the box gutters of two joined roofs stored in the other order', () => {
  const reversed = oneStory([
    gutteredOnEveryEave(crossGableRoof()),
    gutteredOnEveryEave(mainRoof()),
  ])

  it('gives each roof the same trough parts, still split along the valleys', () => {
    expect(placedOf(reversed, WING).order).toBeLessThan(placedOf(reversed, MAIN).order)
    const [main, wing] = [joinedGeometryOf(reversed, MAIN), joinedGeometryOf(reversed, WING)]

    expectSplitAlongTheValleys(main, wing)
    expect(partsAsSets(main)).toEqual(partsAsSets(joinedGeometryOf(GUTTERED_PAIR, MAIN)))
    expect(partsAsSets(wing)).toEqual(partsAsSets(joinedGeometryOf(GUTTERED_PAIR, WING)))
  })
})

describe('a narrower box gutter on the wing than on the main roof', () => {
  const unequal = oneStory([
    gutteredOnEveryEave(mainRoof()),
    gutteredOnEveryEave(crossGableRoof(), {
      kind: 'box',
      width: 150,
      depth: 100,
      liner: 'terne',
    }),
  ])
  const main = () => joinedGeometryOf(unequal, MAIN)
  const wing = () => joinedGeometryOf(unequal, WING)

  it('stops each trough with an end on the valley, back to back with the other', () => {
    const [mainParts, wingParts] = [main(), wing()]

    expect(mainParts.gutters.ends).toHaveLength(MAIN_VALLEY_ENDS.length)
    expectEnds(mainParts, MAIN_VALLEY_ENDS, TROUGH_HEIGHTS)
    expect(wingParts.gutters.ends).toHaveLength(
      NARROW_VALLEY_ENDS.length + NARROW_GABLE_ENDS.length,
    )
    expectEnds(wingParts, [...NARROW_VALLEY_ENDS, ...NARROW_GABLE_ENDS], NARROW_HEIGHTS)
  })

  it('keeps each trough floor on its own side of the valleys', () => {
    const [mainParts, wingParts] = [main(), wing()]
    const coverOf = (point: Point) => [isCoveredBy(mainParts, point), isCoveredBy(wingParts, point)]
    const wingAlone: Point[] = [
      { x: 2700, y: -350 },
      { x: 7300, y: -350 },
    ]
    const pastTheWingBacks: Point[] = [
      { x: 2780, y: -330 },
      { x: 7220, y: -330 },
    ]

    for (const point of ON_THE_MAIN_SIDE) expect(coverOf(point)).toEqual([true, false])
    for (const point of wingAlone) expect(coverOf(point)).toEqual([false, true])
    for (const point of pastTheWingBacks) expect(coverOf(point)).toEqual([false, false])
  })

  it('stops the faces of each roof at the back line of its own trough', () => {
    const [mainFaces, wingFaces] = [main().faces, wing().faces]

    for (const x of [2750, 7250]) {
      expect(hasCornerAt(wingFaces, { x, y: -250, height: NARROW_HEIGHTS.backTop })).toBe(true)
    }
    for (const x of [2800, 7200]) {
      expect(hasCornerAt(mainFaces, { x, y: -200, height: TROUGH_HEIGHTS.backTop })).toBe(true)
    }
  })
})
