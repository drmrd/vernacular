// A 10 m by 6 m hip with a cross-gable wing whose eaves run into its south eave at two inside
// corners. The plates are at 2700 mm, so each eave line stands at 2500, the floor of a 125 mm
// deep trough at 2375, and the roof surface at the back line, 200 mm in, at 2600.
import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Point } from '../model/types'
import { joinedEavesOf } from './joined-roof-eaves-test-support'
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
  ON_THE_WING_SIDE,
  TROUGH_HEIGHTS,
  WING,
} from './joined-roof-gutters-test-support'
import { joinedLinesOf } from './joined-roof-lines-test-support'
import {
  crossGableRoof,
  gableAcrossHipRoof,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  shortGableRoof,
} from './joined-roof-samples-test-support'
import type { RoofGeometry } from './roof-geometry'
import {
  edgeIdsOf,
  endAt,
  expectFacing,
  NO_PARTS,
  type ExpectedEnd,
} from './roof-gutter-samples-test-support'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'
import { hasCornerAt, visibleFacesOf } from './visible-roof-faces-test-support'

const BACK_HEIGHT_MM = TROUGH_HEIGHTS.backTop
const ROUNDING_MM = 0.5

function runOf(edgeId: string, from: Point, to: Point): string {
  const at = ({ x, y }: Point) => `(${Math.round(x)}, ${Math.round(y)})`
  return `${edgeId} from ${at(from)} to ${at(to)}`
}

function centroidsOf({ gutters }: RoofGeometry): Point[] {
  return gutters.floors.map(({ corners }) => ({
    x: corners.reduce((sum, { x }) => sum + x, 0) / corners.length,
    y: corners.reduce((sum, { y }) => sum + y, 0) / corners.length,
  }))
}

function level(from: [number, number], to: [number, number]): PlanLine {
  return {
    from: { x: from[0], y: from[1], height: BACK_HEIGHT_MM },
    to: { x: to[0], y: to[1], height: BACK_HEIGHT_MM },
  }
}

const MAIN_BACKS: PlanLine[] = [
  level([-200, -200], [2800, -200]),
  level([7200, -200], [10200, -200]),
  level([10200, -200], [10200, 6200]),
  level([10200, 6200], [-200, 6200]),
  level([-200, 6200], [-200, -200]),
]
const WING_BACKS: PlanLine[] = [
  level([2800, -1300], [2800, -200]),
  level([7200, -1300], [7200, -200]),
]

const WING_ENDS: ExpectedEnd[] = [
  { edgeId: 'west', eave: { x: 2600, y: -1300 }, back: { x: 2800, y: -1300 }, faces: NORTHWARD },
  { edgeId: 'east', eave: { x: 7400, y: -1300 }, back: { x: 7200, y: -1300 }, faces: NORTHWARD },
]

/** Points under one trough alone, of the main roof first and then of the wing. */
const UNDER_MAIN: Point[] = [
  { x: 1000, y: -300 },
  { x: 9000, y: -300 },
]
const UNDER_WING: Point[] = [
  { x: 2700, y: -900 },
  { x: 7300, y: -900 },
]
function backSidesOf({ gutters }: RoofGeometry): PlanLine[] {
  return gutters.sides
    .filter((side) => side.kind === 'back')
    .map(({ from, to, top }) => ({
      from: { ...from, height: top },
      to: { ...to, height: top },
    }))
}

describe('the box gutters of a hip roof joined by a cross-gable wing', () => {
  const main = () => joinedGeometryOf(GUTTERED_PAIR, MAIN)
  const wing = () => joinedGeometryOf(GUTTERED_PAIR, WING)

  it.each([MAIN, WING])('lines the front of the troughs of %s behind its cut fascias', (roofId) => {
    const { sides } = joinedGeometryOf(GUTTERED_PAIR, roofId).gutters

    const fronts = sides.filter((side) => side.kind === 'front')
    const lined = fronts.map(({ edgeId, from, to }) => runOf(edgeId, from, to))
    const boards = joinedEavesOf(GUTTERED_PAIR, roofId).fascias
    expect(lined.sort()).toEqual(
      boards.map(({ edgeId, from, to }) => runOf(edgeId, to, from)).sort(),
    )
  })

  it('lays exactly one trough floor at each point of the inside corners', () => {
    const [mainParts, wingParts] = [main(), wing()]

    for (const center of centroidsOf(mainParts)) {
      expect(
        pointInPolygon(
          center,
          crossGableRoof().outline.map(({ start }) => start),
        ),
      ).toBe(false)
    }
    for (const center of centroidsOf(wingParts)) {
      expect(
        pointInPolygon(
          center,
          mainRoof().outline.map(({ start }) => start),
        ),
      ).toBe(false)
    }
    for (const point of UNDER_MAIN) expect(isCoveredBy(mainParts, point)).toBe(true)
    for (const point of UNDER_WING) expect(isCoveredBy(wingParts, point)).toBe(true)
    expectSplitAlongTheValleys(mainParts, wingParts)
    for (const { height } of [mainParts, wingParts].flatMap(({ gutters }) => gutters.floors)) {
      expect(height).toBeCloseTo(TROUGH_HEIGHTS.floor)
    }
  })

  it('keeps the ends of the wing troughs at its gable, and drops the ends inside the hip', () => {
    const { ends } = wing().gutters

    expect(ends).toHaveLength(WING_ENDS.length)
    for (const expected of WING_ENDS) {
      expectFacing(endAt(ends, expected, TROUGH_HEIGHTS), expected.faces)
    }
    expect(main().gutters.ends).toEqual([])
  })

  it('stops the faces of both roofs at the back lines, which meet on the valleys', () => {
    const [mainFaces, wingFaces] = [main().faces, wing().faces]

    for (const { x, y } of mainFaces.flatMap(({ corners }) => corners)) {
      expect(Math.abs(x - 5000)).toBeLessThanOrEqual(5200 + ROUNDING_MM)
      expect(Math.abs(y - 3000)).toBeLessThanOrEqual(3200 + ROUNDING_MM)
    }
    for (const { x } of wingFaces.flatMap(({ corners }) => corners)) {
      expect(Math.abs(x - 5000)).toBeLessThanOrEqual(2200 + ROUNDING_MM)
    }
    for (const x of [2800, 7200]) {
      const corner = { x, y: -200, height: BACK_HEIGHT_MM }
      expect(hasCornerAt(mainFaces, corner)).toBe(true)
      expect(hasCornerAt(wingFaces, corner)).toBe(true)
    }
  })

  it.each([
    { roofId: MAIN, backs: MAIN_BACKS },
    { roofId: WING, backs: WING_BACKS },
  ])('draws gutter lines along the remaining back sides of $roofId only', ({ roofId, backs }) => {
    const geometry = joinedGeometryOf(GUTTERED_PAIR, roofId)
    const { lines } = geometry

    const added = lines.filter((line) => String(line.kind) === 'gutter')
    expect(isSameLineSet(added, backs), JSON.stringify(added)).toBe(true)
    const lined = backSidesOf(geometry)
    expect(isSameLineSet(lined, backs), JSON.stringify(lined)).toBe(true)
    expect(lines.filter((line) => String(line.kind) !== 'gutter')).toEqual(
      joinedLinesOf(GUTTERED_PAIR, roofId),
    )
  })
})

describe('a joined roof with no box gutter', () => {
  it('has no gutter parts and whole faces beside a roof that has a gutter', () => {
    const project = oneStory([gutteredOnEveryEave(mainRoof()), crossGableRoof()])

    const wing = joinedGeometryOf(project, WING)

    expect(wing.gutters).toEqual(NO_PARTS)
    expect(wing.faces).toEqual(visibleFacesOf(project, WING))
    const main = joinedGeometryOf(project, MAIN)
    expect(edgeIdsOf(main.gutters.floors)).toContain('south')
    expect(main.gutters.ends).toHaveLength(MAIN_VALLEY_ENDS.length)
    for (const expected of MAIN_VALLEY_ENDS) {
      expectFacing(endAt(main.gutters.ends, expected, TROUGH_HEIGHTS), expected.faces)
    }
    for (const point of ON_THE_MAIN_SIDE) expect(isCoveredBy(main, point)).toBe(true)
    for (const point of ON_THE_WING_SIDE) expect(isCoveredBy(main, point)).toBe(false)
  })

  it.each([
    { name: 'the cross gable', roofs: [mainRoof(), crossGableRoof()] },
    { name: 'the short gable', roofs: [mainRoof(), shortGableRoof()] },
    { name: 'the gable across the hip', roofs: [mainRoof(), gableAcrossHipRoof()] },
    { name: 'the two legs', roofs: [legARoof(), legBRoof()] },
  ])('joins as before where no roof of $name has a gutter', ({ roofs }) => {
    const project = oneStory(roofs)

    for (const { id } of roofs) {
      const geometry = joinedGeometryOf(project, id)
      const eaves = joinedEavesOf(project, id)

      expect(geometry.gutters).toEqual(NO_PARTS)
      expect(geometry.faces).toEqual(visibleFacesOf(project, id))
      expect(geometry.lines).toEqual(joinedLinesOf(project, id))
      expect(geometry.soffits).toEqual(eaves.soffits)
      expect(geometry.fascias).toEqual(eaves.fascias)
      expect(geometry.eaveEnds).toEqual(eaves.eaveEnds)
    }
  })
})
