import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  junctionFadeGroups,
  linePath,
  type OpeningSceneNode,
  type Point,
  type WallSceneNode,
} from '../../core'
import { wallGraphOfNodes } from '../../core/scene/wall-node-test-support'
import { at, partitionEndingAt } from '../../core/topology/partition-end-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import {
  centeredOpening,
  drawnRolesOf,
  HEIGHT,
  horizontalWall,
  meshesOf,
} from './wall-test-support'
import { roleTriangles, type WorldTriangle } from './wall-winding-test-support'

const LENGTH = 8000
const PARTITION = 114
const ON_PLANE_MM = 0.01
/** Areas in mm² agree to within 50: the vertices are single-precision floats. */
const AREA_DIGITS = -2
/** Plan y maps to world -z, so the far face at y = 150 lies at z = -150. */
const FAR_Z = -150
const NEAR_Z = 150

const nodeOf = (id: string, [start, end]: [Point, Point], thickness: number): WallSceneNode =>
  horizontalWall({ id: `wall:${id}`, path: linePath(start, end), thickness })

const nodesEndingAt = (end: number): WallSceneNode[] =>
  partitionEndingAt(at(0, end)).map((wall) =>
    nodeOf(wall.id, [wall.start, wall.end], wall.thickness),
  )

function meshesFor(walls: WallSceneNode[], openings: OpeningSceneNode[] = []): THREE.Mesh[] {
  const materials = new NeutralMaterialProvider()
  return meshesOf(buildFloorWalls({ walls, openings, materials }))
}

const trianglesOf = (mesh: THREE.Mesh): WorldTriangle[] =>
  [...drawnRolesOf(mesh)].flatMap((role) => roleTriangles(mesh, role ?? ''))

const areaOf = (triangles: readonly WorldTriangle[]): number =>
  triangles.reduce((sum, { corners: [a, b, c] }) => sum + new THREE.Triangle(a, b, c).getArea(), 0)

/** The area of the long face of the through wall on the plane z. */
function faceArea(meshes: readonly THREE.Mesh[], z: number): number {
  const faces = meshes
    .filter((mesh) => mesh.userData.entityId === 'wall:through')
    .flatMap(trianglesOf)
    .filter(({ corners }) => corners.every((corner) => Math.abs(corner.z - z) < ON_PLANE_MM))
  return areaOf(faces)
}

/** The span of world z of each mesh of the named walls that has any area. */
function zSpans(meshes: readonly THREE.Mesh[], wallIds: readonly string[]): [number, number][] {
  return meshes
    .filter((mesh) => wallIds.includes(mesh.userData.entityId as string))
    .filter((mesh) => areaOf(trianglesOf(mesh)) > 1)
    .map((mesh) => {
      const { min, max } = new THREE.Box3().setFromObject(mesh)
      return [Math.round(min.z), Math.round(max.z)]
    })
}

describe('a partition that ends inside a wall, in the 3D view', () => {
  it.each([0, 20, 150])(
    'leaves the far face whole and draws no end piece when it ends %s mm past the center line',
    (end) => {
      const walls = nodesEndingAt(end)

      const meshes = meshesFor(walls)

      expect(faceArea(meshes, FAR_Z)).toBeCloseTo(LENGTH * HEIGHT, AREA_DIGITS)
      expect(faceArea(meshes, NEAR_Z)).toBeCloseTo((LENGTH - PARTITION) * HEIGHT, AREA_DIGITS)
      expect(zSpans(meshes, ['wall:partition'])).toEqual([[NEAR_Z, 3000]])
      const [group] = junctionFadeGroups(wallGraphOfNodes(walls), walls, [])
      const keys = meshes.flatMap((mesh) => (mesh.userData.junctionKey as string | undefined) ?? [])
      expect(keys).toEqual([group?.edgeIndexes.join(':')])
    },
  )

  it('cuts a door across the junction as it does at a tee', () => {
    const door = centeredOpening({
      hostWallId: 'through',
      center: at(0, 0),
      hostThickness: 300,
    })
    const faceAreas = (end: number) => {
      const meshes = meshesFor(nodesEndingAt(end), [door])
      return [faceArea(meshes, FAR_Z), faceArea(meshes, NEAR_Z)].map(Math.round)
    }

    const [far, near] = faceAreas(0)

    expect(far).toBeLessThan(LENGTH * HEIGHT)
    expect(faceAreas(20)).toEqual([far, near])
  })

  it('draws neither short piece of two partitions in line, with a door up to the end of one', () => {
    const walls = [
      nodeOf('through', [at(-4000, 0), at(4000, 0)], 300),
      nodeOf('south', [at(0, -3000), at(0, 50)], PARTITION),
      nodeOf('north', [at(0, 3000), at(0, -50)], PARTITION),
    ]
    const width = 813
    const door = centeredOpening({
      hostWallId: 'south',
      center: at(0, 50 - width / 2),
      along: { x: 0, y: 1 },
      normal: { x: -1, y: 0 },
      width,
      hostThickness: PARTITION,
    })

    const meshes = meshesFor(walls, [door])

    const spans = zSpans(meshes, ['wall:south', 'wall:north'])
    expect(spans.sort(([left = 0], [right = 0]) => left - right)).toEqual([
      [-3000, -NEAR_Z],
      [NEAR_Z, 3000],
    ])
  })
})
