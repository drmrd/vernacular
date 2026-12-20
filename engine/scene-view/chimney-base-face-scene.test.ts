import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, scopeSceneGraph, sceneGraphForFloor, type Point } from '../../core'

import {
  AREA_PRECISION,
  BASEMENT,
  BASEMENT_ELEVATION_MM,
  GROUND,
  STACK_CENTER,
  STACK_SIZE_MM,
  TOP,
  TOP_ELEVATION_MM,
  UPPER,
  UPPER_ELEVATION_MM,
  areaOf,
  covers,
  downFacingAt,
  houseOf,
  stackTriangles,
  upwardHits,
  viewOf,
} from './chimney-base-face-scene-test-support'

const INSET_MM = 50
const HOUSE_WIDTH_MM = 4000
const OVERHANG_WIDTH_MM = 6000

/** A ground floor 4 m wide, two floors above it 6 m wide, and a stack over the overhang from the first of them. */
const overhangingHouse = () =>
  houseOf(
    [
      { id: GROUND, elevation: 0, width: HOUSE_WIDTH_MM },
      { id: UPPER, elevation: UPPER_ELEVATION_MM, width: OVERHANG_WIDTH_MM },
      { id: TOP, elevation: TOP_ELEVATION_MM, width: OVERHANG_WIDTH_MM },
    ],
    UPPER,
  )

const probesAround = (center: Point): Point[] => {
  const half = STACK_SIZE_MM / 2 - INSET_MM
  return [
    center,
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
  ]
}

describe('a stack whose base floor overhangs the floor below', () => {
  const triangles = stackTriangles(viewOf(deriveSceneGraph(overhangingHouse())))

  it.each([
    ['at its base, so that looking up from below does not see into it', UPPER_ELEVATION_MM],
    ['at the base of the segment above it, whatever is drawn below', TOP_ELEVATION_MM],
  ])('closes the stack %s', (_, height) => {
    const base = downFacingAt(triangles, height)

    expect(areaOf(base)).toBeCloseTo(STACK_SIZE_MM * STACK_SIZE_MM, AREA_PRECISION)
    for (const probe of probesAround(STACK_CENTER)) {
      expect(covers(base, probe), `${probe.x}, ${probe.y}`).toBe(true)
    }
  })
})

describe('a stack seen with the floors below it hidden', () => {
  it('is hit by a ray that goes up inside its footprint when only the upper floor is shown', () => {
    const house = houseOf(
      [
        { id: GROUND, elevation: 0, width: OVERHANG_WIDTH_MM },
        { id: UPPER, elevation: UPPER_ELEVATION_MM, width: OVERHANG_WIDTH_MM },
      ],
      GROUND,
    )
    const view = viewOf(sceneGraphForFloor(deriveSceneGraph(house), UPPER))

    for (const probe of probesAround(STACK_CENTER)) {
      const [first] = upwardHits(view, probe, UPPER_ELEVATION_MM)
      expect(first, `${probe.x}, ${probe.y}`).toMatchObject({ ofStack: true, facesDown: true })
    }
  })

  it('is hit by a ray that goes up inside its footprint when the underground levels are hidden', () => {
    const house = houseOf(
      [
        { id: BASEMENT, elevation: BASEMENT_ELEVATION_MM, width: OVERHANG_WIDTH_MM },
        { id: GROUND, elevation: 0, width: OVERHANG_WIDTH_MM },
      ],
      BASEMENT,
    )
    const aboveGrade = scopeSceneGraph(deriveSceneGraph(house), (floorId) => floorId !== BASEMENT)
    const view = viewOf(aboveGrade)

    for (const probe of probesAround(STACK_CENTER)) {
      const [first] = upwardHits(view, probe, 0)
      expect(first, `${probe.x}, ${probe.y}`).toMatchObject({ ofStack: true, facesDown: true })
    }
  })
})
