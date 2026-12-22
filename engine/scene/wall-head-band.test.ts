import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import {
  houseFloor,
  houseProject,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from '../../core/bay/bay-test-support'
import type { Bay } from '../../core/model/bay'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { meshesOf, SOLID_MASONRY_BRICK_TOTAL } from './wall-test-support'
import { isOverOpenStretch } from './wall-span'

const HOST = 'wall:south'
const HEAD_MM = 2200
const WALL_TOP_MM = 2700
const HALF_WALL_MM = 75
/** Two samples this close on a plane are one point. */
const TOLERANCE_MM = 0.1
const SAMPLE_STEP_X_MM = 2.5
const SAMPLE_STEP_Y_MM = 25
const FLAT_MM = 0.01

function wallsOf(bay: Bay, constructionProfile?: string): THREE.Mesh[] {
  const walls = houseWalls().map((wall) =>
    constructionProfile === undefined ? wall : { ...wall, constructionProfile },
  )
  const floor = houseFloor([bay], { walls })
  const scene = deriveSceneGraph(houseProject(floor))
  const group = buildFloorWalls({
    walls: scene.walls,
    openings: scene.openings,
    materials: new NeutralMaterialProvider(),
  })
  group.updateMatrixWorld(true)
  return meshesOf(group)
}

const hostMeshes = (meshes: readonly THREE.Mesh[]) =>
  meshes.filter((mesh) => mesh.userData.entityId === HOST)
const bandOf = (meshes: readonly THREE.Mesh[]) => {
  const [band, ...others] = hostMeshes(meshes).filter(isOverOpenStretch)
  expect(others, 'one band over the open stretch').toHaveLength(0)
  if (band === undefined) throw new Error('no band over the open stretch')
  return band
}
const hostPiecesOf = (meshes: readonly THREE.Mesh[]) =>
  hostMeshes(meshes).filter((mesh) => !isOverOpenStretch(mesh))

type Triangle = [THREE.Vector3, THREE.Vector3, THREE.Vector3]

function worldTriangles(mesh: THREE.Mesh): Triangle[] {
  const position = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.index
  const count = index === null ? position.count : index.count
  const at = (i: number) =>
    new THREE.Vector3()
      .fromBufferAttribute(position, index === null ? i : index.getX(i))
      .applyMatrix4(mesh.matrixWorld)
  const triangles: Triangle[] = []
  for (let i = 0; i + 2 < count; i += 3) triangles.push([at(i), at(i + 1), at(i + 2)])
  return triangles
}

type Axis = 'x' | 'y' | 'z'

/** The triangles of `meshes` that lie flat in the plane where `axis` is `value`. */
function trianglesInPlane(meshes: readonly THREE.Mesh[], axis: Axis, value: number): Triangle[] {
  return meshes
    .flatMap(worldTriangles)
    .filter((triangle) => triangle.every((corner) => Math.abs(corner[axis] - value) < FLAT_MM))
}

function contains(triangle: Triangle, [u, v]: [Axis, Axis], p: [number, number]): boolean {
  const [a, b, c] = triangle
  const side = (from: THREE.Vector3, to: THREE.Vector3) =>
    (to[u] - from[u]) * (p[1] - from[v]) - (to[v] - from[v]) * (p[0] - from[u])
  const signs = [side(a, b), side(b, c), side(c, a)]
  return signs.every((s) => s > TOLERANCE_MM) || signs.every((s) => s < -TOLERANCE_MM)
}

function sampleStep(axis: Axis): number {
  return axis === 'x' ? SAMPLE_STEP_X_MM : SAMPLE_STEP_Y_MM
}

/** Sample points that fall in the middle of a grid cell over the bounds of `triangles`. */
function samplePoints(triangles: Triangle[], [u, v]: [Axis, Axis]): [number, number][] {
  const corners = triangles.flat()
  const along = (axis: Axis) => {
    const values = corners.map((corner) => corner[axis])
    const [min, max] = [Math.min(...values), Math.max(...values)]
    const step = sampleStep(axis)
    return Array.from({ length: Math.floor((max - min) / step) }, (_, i) => min + (i + 0.5) * step)
  }
  return along(u).flatMap((a) => along(v).map((b): [number, number] => [a, b]))
}

/** How many sample points of the plane lie inside both a triangle of `first` and one of `second`. */
function overlapSamples(first: Triangle[], second: Triangle[], axes: [Axis, Axis]): number {
  const inside = (triangles: Triangle[], point: [number, number]) =>
    triangles.some((triangle) => contains(triangle, axes, point))
  return samplePoints(first, axes).filter((point) => inside(first, point) && inside(second, point))
    .length
}

describe('the band of host wall over the open stretch of a bay with a head', () => {
  it('is as thick as the host wall construction profile, flush with both faces of the wall', () => {
    const meshes = wallsOf(southBay({ headHeight: HEAD_MM }), 'solid-masonry-brick')
    const corners = worldTriangles(bandOf(meshes)).flat()
    const zs = corners.map((corner) => corner.z)

    expect(Math.min(...zs)).toBeCloseTo(-SOLID_MASONRY_BRICK_TOTAL / 2, 1)
    expect(Math.max(...zs)).toBeCloseTo(SOLID_MASONRY_BRICK_TOTAL / 2, 1)
  })

  describe.each([
    ['a canted bay', southBay({ headHeight: HEAD_MM })],
    ['a box bay', sampleBoxBay({ side: 'negative', headHeight: HEAD_MM })],
    ['a bow of 3 facets', sampleBowBay({ side: 'negative', segments: 3, headHeight: HEAD_MM })],
    ['a bow of 9 facets', sampleBowBay({ side: 'negative', segments: 9, headHeight: HEAD_MM })],
  ])('beside the mitered pieces of the host wall at the ends of %s', (_, bay) => {
    it.each([
      { face: 'the room face', axis: 'z', value: -HALF_WALL_MM, axes: ['x', 'y'] },
      { face: 'the top of the wall', axis: 'y', value: WALL_TOP_MM, axes: ['x', 'z'] },
    ] as const)('shares no area with them on $face', ({ axis, value, axes }) => {
      const meshes = wallsOf(bay)
      const band = trianglesInPlane([bandOf(meshes)], axis, value)
      const beside = trianglesInPlane(hostPiecesOf(meshes), axis, value)

      expect(band.length, 'the band has a flat face here').toBeGreaterThan(0)
      expect(overlapSamples(band, beside, [...axes])).toBe(0)
    })
  })

  it.each([WALL_TOP_MM, 3000])(
    'is not built when the head is at %s mm, at or above the top of the wall',
    (headHeight) => {
      const host = hostMeshes(wallsOf(southBay({ headHeight })))
      const tops = host
        .flatMap(worldTriangles)
        .flat()
        .map((corner) => corner.y)

      expect(host.filter(isOverOpenStretch)).toHaveLength(0)
      expect(Math.max(...tops)).toBeLessThanOrEqual(WALL_TOP_MM)
    },
  )
})
