// A 10 m by 6 m hip with a cross-gable wing whose eaves run into its south eave at two inside
// corners. The plates are at 2700 mm, so each eave line stands at 2500, the floor of a 125 mm
// deep trough at 2375, and the roof surface at the back line, 200 mm in, at 2600.
import { expect } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { RoofGutter } from '../index'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { crossGableRoof, mainRoof, oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofGeometry } from './roof-geometry'
import { HOUSE_GUTTER, type ExpectedEnd, type Heights } from './roof-gutter-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

export const MAIN = 'roof-sample'
export const WING = 'roof-gable'
export const TROUGH_HEIGHTS: Heights = { floor: 2375, eaveLine: 2500, backTop: 2600 }
export const NORTHWARD = { x: 0, y: 1, z: 0 }

export function gutteredOnEveryEave(roof: Roof, gutter: RoofGutter = HOUSE_GUTTER): Roof {
  const outline = roof.outline.map((edge) => (edge.kind === 'eave' ? { ...edge, gutter } : edge))
  return { ...roof, outline }
}

export const GUTTERED_PAIR = oneStory([
  gutteredOnEveryEave(mainRoof()),
  gutteredOnEveryEave(crossGableRoof()),
])

export function joinedGeometryOf(project: Pick<Project, 'floors'>, roofId: string): RoofGeometry {
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

export function isCoveredBy({ gutters }: RoofGeometry, point: Point): boolean {
  return gutters.floors.some(({ corners }) => pointInPolygon(point, corners))
}

/** Points where the two eaves overlap at the inside corners, on each side of the valleys. */
export const ON_THE_MAIN_SIDE: Point[] = [
  { x: 2650, y: -300 },
  { x: 2700, y: -250 },
  { x: 7350, y: -300 },
  { x: 7300, y: -250 },
]
export const ON_THE_WING_SIDE: Point[] = [
  { x: 2700, y: -350 },
  { x: 2750, y: -300 },
  { x: 7300, y: -350 },
  { x: 7250, y: -300 },
]

export function expectSplitAlongTheValleys(main: RoofGeometry, wing: RoofGeometry): void {
  for (const point of ON_THE_MAIN_SIDE) {
    expect([isCoveredBy(main, point), isCoveredBy(wing, point)]).toEqual([true, false])
  }
  for (const point of ON_THE_WING_SIDE) {
    expect([isCoveredBy(main, point), isCoveredBy(wing, point)]).toEqual([false, true])
  }
}

/** Where a main trough stops on a valley when no wing trough carries it on. */
export const MAIN_VALLEY_ENDS: ExpectedEnd[] = [
  {
    edgeId: 'south',
    eave: { x: 2600, y: -400 },
    back: { x: 2800, y: -200 },
    faces: { x: -Math.SQRT1_2, y: Math.SQRT1_2, z: 0 },
  },
  {
    edgeId: 'south',
    eave: { x: 7400, y: -400 },
    back: { x: 7200, y: -200 },
    faces: { x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0 },
  },
]
