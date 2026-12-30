import { cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { exteriorRegionRef, surfaceKey, type Point, type SurfaceTreatment } from '../../core'
import {
  SAMPLE_BAY_OUTER_CORNERS,
  houseFloor,
  houseProject,
  southBay,
} from '../../core/bay/bay-house-test-support'
import {
  FINISHES,
  HALF_WALL_MM,
  MID,
  OUTDOORS,
  storyCladding,
} from '../../editor/plan/cladding-on-the-plan-test-support'
import { mountCladPlan } from '../../editor/plan/live-cladding-test-support'
import {
  cladWalls,
  eastward,
  northward,
  seen,
  southward,
  westward,
  type Look,
} from '../../engine/scene/outdoor-wall-faces-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The front of the sample bay: the y of its outer face line. */
const BAY_FRONT_FACE_Y = SAMPLE_BAY_OUTER_CORNERS[1]!.y
const SLANT_MM = MID * Math.SQRT1_2
const STAND_OFF_MM = 400

/** A look square onto a slanted facet of the bay, from outside, at the middle of its centerline. */
function ontoFacet(middle: Point, toward: Point): Look {
  return {
    from: { x: middle.x - toward.x * STAND_OFF_MM, y: middle.y - toward.y * STAND_OFF_MM },
    toward,
  }
}

const NORTH_EASTWARD = { x: Math.SQRT1_2, y: Math.SQRT1_2 }
const NORTH_WESTWARD = { x: -Math.SQRT1_2, y: Math.SQRT1_2 }

/** For each outdoor edge, the middle of its strip on the plan and a look at it in 3D. */
const OUTDOOR_EDGES: Record<string, { strip: Point; look: Look }> = {
  southWest: { strip: { x: 1000, y: -MID }, look: northward(1000, -HALF_WALL_MM) },
  southEast: { strip: { x: 7000, y: -MID }, look: northward(7000, -HALF_WALL_MM) },
  bayWest: {
    strip: { x: 3100 - SLANT_MM, y: -300 - SLANT_MM },
    look: ontoFacet({ x: 3100, y: -300 }, NORTH_EASTWARD),
  },
  bayFront: { strip: { x: 4000, y: -600 - MID }, look: northward(4000, BAY_FRONT_FACE_Y) },
  bayEast: {
    strip: { x: 4900 + SLANT_MM, y: -300 - SLANT_MM },
    look: ontoFacet({ x: 4900, y: -300 }, NORTH_WESTWARD),
  },
  east: { strip: OUTDOORS.east, look: westward(8000 + HALF_WALL_MM, 3000) },
  north: { strip: OUTDOORS.north, look: southward(4000, 6000 + HALF_WALL_MM) },
  west: { strip: OUTDOORS.west, look: eastward(-HALF_WALL_MM, 3000) },
}

const eachEdge = <T>(of: (edge: { strip: Point; look: Look }) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(OUTDOOR_EDGES).map(([name, edge]) => [name, of(edge)]))

const nameOf = (finish: SurfaceTreatment | undefined): string[] =>
  Object.entries(FINISHES).flatMap(([name, known]) => (known === finish ? [name] : []))

it('shows on each outdoor edge of the plan the finish that the 3D wall draws there', () => {
  const floor = houseFloor([southBay({ facets: [{}, {}, {}] })])
  const paint = Object.fromEntries(
    [
      storyCladding(FINISHES.stucco),
      [exteriorRegionRef('north', 'right'), FINISHES.clapboard] as const,
    ].map(([ref, finish]) => [surfaceKey(ref), finish]),
  )
  const scene = cladWalls(floor, { paint })
  // The name of a material of the 3D walls ends in the key of the surface that it draws.
  const inThreeD = eachEdge(({ look }) => nameOf(paint[seen(scene, look).material.split('|')[1]!]))
  expect(inThreeD).toEqual({ ...eachEdge(() => ['stucco']), north: ['clapboard'] })

  const plan = mountCladPlan({ ...houseProject(floor), paint })

  expect(plan.finishesAt(eachEdge(({ strip }) => strip))).toEqual(inThreeD)
})
