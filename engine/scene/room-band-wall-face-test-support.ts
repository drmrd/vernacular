import * as THREE from 'three'
import { expect } from 'vitest'

import { deriveSceneGraph, type Project, type SurfaceRef } from '../../core'
import { facetWallId } from '../../core/scene/bay-node-id'
import { houseWithUpperFloor, southBay } from '../../core/bay/bay-house-test-support'
import { ONE_ROOM, type UpperLine } from '../../core/scene/outer-wall-faces-test-support'
import { sceneOnce } from '../testing'
import { level, type Sight } from './room-slab-band-test-support'

// An upper story 3000 mm over a story with 2438 mm walls, so the band is the stretch between them.
export const IN_THE_BAND_MM = 2700
export const ABOVE_THE_FLOOR_MM = 3100

const SIDE_MM = 3000
const HALF_SIDE_MM = SIDE_MM / 2
/** Two places along a side, a quarter of the way in from each end. */
const NEAR_PLACE_MM = 750
const FAR_PLACE_MM = SIDE_MM - NEAR_PLACE_MM
const OUTSIDE_MM = 2000
/** The far outer face of `ONE_ROOM`, half a wall past its far wall lines. */
const FAR_FACE_MM = 3100

export const faceOf = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

/** Level sights from outside onto the sides of `ONE_ROOM`, each at a place along its side. */
export const fromMinusY = (x: number): Sight => ({
  from: { x, y: -OUTSIDE_MM },
  to: { x, y: 0 },
})
export const fromPlusX = (y: number): Sight => ({
  from: { x: FAR_FACE_MM + OUTSIDE_MM, y },
  to: { x: 0, y },
})
export const fromPlusY = (x: number): Sight => ({
  from: { x, y: FAR_FACE_MM + OUTSIDE_MM },
  to: { x, y: 0 },
})
export const fromMinusX = (y: number): Sight => ({
  from: { x: -OUTSIDE_MM, y },
  to: { x: 0, y },
})

/** Each side of `ONE_ROOM` with its wall and two places along it. */
export const SIDES_OF_ONE_ROOM = [
  { wall: 'upper-0', onto: fromMinusY },
  { wall: 'upper-1', onto: fromPlusX },
  { wall: 'upper-2', onto: fromPlusY },
  { wall: 'upper-3', onto: fromMinusX },
].map(({ wall, onto }) => ({ wall, sights: [onto(NEAR_PLACE_MM), onto(FAR_PLACE_MM)] as const }))

/** `ONE_ROOM` with its first side made of two walls in line, the second drawn backward. */
export const TWO_WALLS_IN_LINE: UpperLine[] = [
  [0, 0, HALF_SIDE_MM, 0],
  [SIDE_MM, 0, HALF_SIDE_MM, 0],
  ...ONE_ROOM.slice(1),
]

/** A house of two stories with a bay on the upper one, which stands over nothing. */
export function houseWithOriel(): Project {
  return houseWithUpperFloor([southBay({ support: 'bracket', hostWallId: 'upper-south' })])
}

/** Heights for that house, whose walls below are 2700 high. */
export const IN_THE_ORIEL_BAND_MM = 2850

/** Level sights onto the middle of each facet of the bay, square to the facet. */
export const FACET_SIGHTS: readonly { facet: string; sight: Sight }[] = [
  { facet: 'the west side', from: { x: 2068.9, y: -1375 }, to: { x: 3068.9, y: -375 } },
  { facet: 'the front', from: { x: 4000, y: -2675 }, to: { x: 4000, y: -675 } },
  { facet: 'the east side', from: { x: 5931.1, y: -1375 }, to: { x: 4931.1, y: -375 } },
].map(({ facet, from, to }) => ({ facet, sight: { from, to } }))

export const FACET_WALL_IDS = [0, 1, 2].map((index) => facetWallId('bay-1', index))

/** The scene a view draws for the house, with the finishes given. */
export function sceneOfHouse(project: Project, options: Parameters<typeof sceneOnce>[1] = {}) {
  const graph = deriveSceneGraph(project)
  const { root, view } = sceneOnce(graph, options)
  root.updateMatrixWorld(true)
  return { graph, root, view }
}

/** What the nearest thing along the sight draws with there: its mesh, material, and coordinates. */
export function drawnAt(root: THREE.Object3D, sight: Sight, height: number) {
  const [hit] = level(sight, height).intersectObject(root, true)
  if (hit === undefined) {
    throw new Error(`expected something from ${sight.from.x}, ${sight.from.y} at ${height}`)
  }
  const mesh = hit.object as THREE.Mesh
  const materials = [mesh.material].flat()
  const material = materials[hit.face!.materialIndex] ?? materials[0]!
  return { mesh, material: material as THREE.MeshStandardMaterial, uv: hit.uv }
}

/**
 * How a surface looks with the material. The view gives each wall a copy of its own to fade, so a
 * wall and the band under it are compared by look and not by instance.
 */
export function lookOf(material: THREE.MeshStandardMaterial) {
  const { type, color, roughness, metalness, opacity, map } = material
  const pattern = map && {
    image: map.source.uuid,
    repeat: map.repeat.toArray(),
    offset: map.offset.toArray(),
    rotation: map.rotation,
  }
  return { type, color: `#${color.getHexString()}`, roughness, metalness, opacity, pattern }
}

const STEP_MM = 100
const UV_PLACES = 4

/** Checks that the coordinates in the band carry on the straight line that the wall above draws. */
export function expectTheSamePattern(
  root: THREE.Object3D,
  sight: Sight,
  heights: { band: number; wall: number },
) {
  const wall = drawnAt(root, sight, heights.wall)
  const higher = drawnAt(root, sight, heights.wall + STEP_MM)
  const below = drawnAt(root, sight, heights.band)
  const steps = (heights.wall - heights.band) / STEP_MM

  expect(wall.material.map).toBeTruthy()
  expect(lookOf(below.material)).toEqual(lookOf(wall.material))
  expect(below.uv, 'coordinates in the band').toBeDefined()
  for (const axis of ['x', 'y'] as const) {
    const expected = wall.uv![axis] - steps * (higher.uv![axis] - wall.uv![axis])
    expect(below.uv![axis], axis).toBeCloseTo(expected, UV_PLACES)
  }
}
