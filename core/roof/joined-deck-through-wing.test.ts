import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofGeometry } from './roof-geometry'
import { crossWingRoof, mansardDeckRoof } from './two-plane-roof-samples-test-support'
import { liesStrictlyInside, othersOf } from './visible-roof-faces-test-support'

const GRID_STEP_MM = 250
const GRID_WEST_MM = -125
const GRID_EAST_MM = 10125
const GRID_SOUTH_MM = -2125
const GRID_NORTH_MM = 8125

/*
 * The deck of the mansard is level at 3000 + 2000 = 5000. The wing stands at 3000 + t, t being the
 * distance in from its eave (x = 2000 or x = 8000), with its ridge on x = 5000 at 3000 + 3000 =
 * 6000. So the wing is below the deck for t < 2000 and above it for t > 2000, and the deck meets
 * the wing slopes along x = 4000 and x = 6000, where it passes through them.
 */
const project = oneStory([mansardDeckRoof(), crossWingRoof()])

function joinedGeometryOf(roofId: string): RoofGeometry {
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

function gridPoints(): Point[] {
  const points: Point[] = []
  for (let x = GRID_WEST_MM; x <= GRID_EAST_MM; x += GRID_STEP_MM) {
    for (let y = GRID_SOUTH_MM; y <= GRID_NORTH_MM; y += GRID_STEP_MM) points.push({ x, y })
  }
  return points
}

describe('a decked mansard whose deck passes through the slopes of a gable wing', () => {
  const geometries = [joinedGeometryOf('mansard-deck'), joinedGeometryOf('cross-wing')]
  const faces = geometries.flatMap((geometry) => geometry.faces)

  it('has faces and lines with finite coordinates', () => {
    expect(numbersIn(geometries).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })

  it('shows no point of the plan on two faces at once', () => {
    expect(faces.length).toBeGreaterThan(0)
    const doubled = gridPoints().filter(
      (point) => faces.filter(({ corners }) => liesStrictlyInside(point, corners)).length > 1,
    )

    expect(doubled).toStrictEqual([])
  })
})
