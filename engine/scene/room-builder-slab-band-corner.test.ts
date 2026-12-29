import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph } from '../../core'
import type { Point, SurfaceRef } from '../../core'
import {
  GROUND,
  WALL_THICKNESS_MM,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
  wallsAround,
} from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions, sceneOnce } from '../testing'
import { pickedNames } from './pick-names-test-support'
import { buildRoomShell } from './room-builder'
import { meshesDrawing } from './room-cut-test-support'
import { ringLength, ringLengthTolerance, sideFaceArea } from './room-side-face-test-support'
import { floorPickOf, level } from './room-slab-band-test-support'

// A chimney stack at an inside corner of an upper story, with one end in line with an outer face.
// The wall of the notch and the outside stretch beside it then make one edge of the cut outline.

const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 3000
const IN_THE_BAND_MM = 2700
const ABOVE_THE_FLOOR_MM = 3100
const LOWER = { width: 4000, depth: 4000 }
// An 8000 mm square without one quarter. Its inside corner stands over a corner of the story below.
const UPPER_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 0 },
  { x: 8000, y: 4000 },
  { x: 4000, y: 4000 },
  { x: 4000, y: 8000 },
  { x: 0, y: 8000 },
]
// Its south side lies on the outer face at y 4057, and its east side on the one at x 4057.
const STACK = { x: 3752, y: 4362 }
const PROBE = { x: 500, y: 500 }
const OUTER_FACE_MM = 4000 + WALL_THICKNESS_MM / 2
const FAR_OUTER_FACE_MM = 8000 + WALL_THICKNESS_MM / 2
const OUTSIDE_STRETCH: { readonly from: Point; readonly to: Point } = {
  from: { x: 6000, y: 9000 },
  to: { x: 6000, y: 4000 },
}
// The ray starts inside the stack, so it meets only what stands beyond the stack.
const NOTCH_WALL = { from: STACK, to: { x: STACK.x, y: 4000 } }
const ON_THE_LINE_MM = 0.5
const VERTICES_PER_TRIANGLE = 3
const PLACES = 0

const graph = deriveSceneGraph(
  projectOf(
    [
      floorWithWalls(GROUND, 0, rectangleWalls(GROUND, { x: 0, y: 0 }, LOWER)),
      floorWithWalls(UPPER, UPPER_ELEVATION_MM, wallsAround(UPPER, UPPER_OUTLINE)),
    ],
    [stackAt(STACK)],
  ),
)
const upper = roomAt(graph, UPPER, PROBE)

function pickInTheHouse(sight: typeof OUTSIDE_STRETCH, height = IN_THE_BAND_MM) {
  const { root } = sceneOnce(graph)
  root.updateMatrixWorld(true)
  return pickedNames(level(sight, height), root)
}

/** The plan x of each corner of the band triangles that stand along the outer face at y 4057. */
function bandAlongTheOuterFace(): number[] {
  const group = buildRoomShell(upper, new NeutralMaterialProvider())
  const bands = meshesDrawing(group, 'exteriorFace').filter(
    (mesh) => (mesh.userData.surface as SurfaceRef | undefined)?.kind !== 'room-floor',
  )
  return bands.flatMap((mesh) => {
    const vertices = readPositions(mesh.geometry as THREE.BufferGeometry)
    return Array.from({ length: vertices.length / VERTICES_PER_TRIANGLE }, (_, index) =>
      vertices.slice(index * VERTICES_PER_TRIANGLE, (index + 1) * VERTICES_PER_TRIANGLE),
    )
      .filter((corners) =>
        corners.every(({ z }) => Math.abs(0 - z - OUTER_FACE_MM) < ON_THE_LINE_MM),
      )
      .flatMap((corners) => corners.map(({ x }) => x))
  })
}

describe('an outside stretch of a slab in line with a chimney notch at an inside corner', () => {
  it('picks as the wall face above it from outside', () => {
    const above = pickInTheHouse(OUTSIDE_STRETCH, ABOVE_THE_FLOOR_MM)

    expect(above.surface?.kind).toBe('wall-face')
    expect(pickInTheHouse(OUTSIDE_STRETCH)).toEqual(above)
  })

  it('is drawn as band from the outer face at the corner to the far end, and no further', () => {
    const along = bandAlongTheOuterFace()

    expect(along.length, 'corners of band triangles on the outer face').toBeGreaterThan(0)
    expect(Math.min(...along)).toBeCloseTo(OUTER_FACE_MM, PLACES)
    expect(Math.max(...along)).toBeCloseTo(FAR_OUTER_FACE_MM, PLACES)
  })

  it('leaves the wall of the notch beside it with the floor', () => {
    expect(pickInTheHouse(NOTCH_WALL)).toEqual(floorPickOf(upper))
  })

  it('keeps the total area of the side faces', () => {
    const thickness = upper.slabThickness!

    const difference = Math.abs(sideFaceArea(upper) - ringLength(upper) * thickness)

    expect(difference).toBeLessThanOrEqual(ringLengthTolerance(upper) * thickness)
  })
})
