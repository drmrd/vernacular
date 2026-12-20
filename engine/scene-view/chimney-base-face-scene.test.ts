import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  CHIMNEY_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  type Point,
  type Project,
} from '../../core'

import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'
import { builtObjects } from './scene-view-test-support'

const GROUND = 'ground'
const UPPER = 'upper'
const TOP = 'top'
const UPPER_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const STACK_SIZE_MM = 610
const STACK_CENTER: Point = { x: 5000, y: 2000 }
const INSET_MM = 50
const HOUSE_DEPTH_MM = 4000
const HOUSE_WIDTH_MM = 4000
const OVERHANG_WIDTH_MM = 6000
const AREA_PRECISION = 3

function walls(prefix: string, width: number) {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: HOUSE_DEPTH_MM },
    { x: 0, y: HOUSE_DEPTH_MM },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `${prefix}-${index}` }),
  )
}

/** A ground floor 4 m wide, two floors above it 6 m wide, and a stack over the overhang from the first of them. */
function overhangingHouse(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      createFloor(GROUND, { id: GROUND, elevation: 0, walls: walls(GROUND, HOUSE_WIDTH_MM) }),
      createFloor(UPPER, {
        id: UPPER,
        elevation: UPPER_ELEVATION_MM,
        walls: walls(UPPER, OVERHANG_WIDTH_MM),
      }),
      createFloor(TOP, {
        id: TOP,
        elevation: TOP_ELEVATION_MM,
        walls: walls(TOP, OVERHANG_WIDTH_MM),
      }),
    ],
    chimneys: [
      createChimney({
        id: 'stack',
        position: STACK_CENTER,
        width: STACK_SIZE_MM,
        depth: STACK_SIZE_MM,
        baseFloorId: UPPER,
      }),
    ],
  }
}

type WorldTriangle = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3]

function worldTrianglesOf(mesh: THREE.Mesh): WorldTriangle[] {
  const positions = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.getIndex()
  const count = index === null ? positions.count : index.count
  const vertexAt = (corner: number): THREE.Vector3 =>
    new THREE.Vector3()
      .fromBufferAttribute(positions, index === null ? corner : index.getX(corner))
      .applyMatrix4(mesh.matrixWorld)
  return Array.from({ length: count / 3 }, (_, triangle) => [
    vertexAt(triangle * 3),
    vertexAt(triangle * 3 + 1),
    vertexAt(triangle * 3 + 2),
  ])
}

/** The triangles of the stacks in the scene, in world space. */
function stackTriangles(project: Project): WorldTriangle[] {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({ graph: deriveSceneGraph(project), edgeOverlay: false, showRoof: true })
  view.frameDrawn()
  view.root.updateMatrixWorld(true)
  const triangles: WorldTriangle[] = []
  for (const object of builtObjects(view.root)) {
    if (object.userData.element.kind !== CHIMNEY_KIND_ID) continue
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) triangles.push(...worldTrianglesOf(child))
    })
  }
  return triangles
}

const normalOf = ([a, b, c]: WorldTriangle): THREE.Vector3 =>
  new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))

/** The triangles that lie flat at the world height and face down. */
function downFacingAt(triangles: readonly WorldTriangle[], height: number): WorldTriangle[] {
  return triangles.filter(
    (triangle) =>
      triangle.every((vertex) => Math.abs(vertex.y - height) < 1e-6) && normalOf(triangle).y < 0,
  )
}

const areaOf = (triangles: readonly WorldTriangle[]): number =>
  triangles.reduce((sum, triangle) => sum + normalOf(triangle).length() / 2, 0)

function covers(triangles: readonly WorldTriangle[], point: Point): boolean {
  return triangles.some((triangle) => {
    const sides = [0, 1, 2].map((corner) => {
      const from = triangle[corner]!
      const to = triangle[(corner + 1) % 3]!
      return (to.x - from.x) * (-point.y - from.z) - (to.z - from.z) * (point.x - from.x)
    })
    return sides.every((side) => side >= 0) || sides.every((side) => side <= 0)
  })
}

describe('a stack whose base floor overhangs the floor below', () => {
  const triangles = stackTriangles(overhangingHouse())

  it('closes the stack at its base so that looking up from below does not see into it', () => {
    const base = downFacingAt(triangles, UPPER_ELEVATION_MM)
    const half = STACK_SIZE_MM / 2 - INSET_MM
    const probes: Point[] = [
      STACK_CENTER,
      { x: STACK_CENTER.x - half, y: STACK_CENTER.y - half },
      { x: STACK_CENTER.x + half, y: STACK_CENTER.y + half },
    ]

    expect(areaOf(base)).toBeCloseTo(STACK_SIZE_MM * STACK_SIZE_MM, AREA_PRECISION)
    for (const probe of probes) expect(covers(base, probe), `${probe.x}, ${probe.y}`).toBe(true)
  })

  it('leaves the floor where the stack goes on up open, because the segment below fills it', () => {
    expect(downFacingAt(triangles, TOP_ELEVATION_MM)).toEqual([])
  })
})
