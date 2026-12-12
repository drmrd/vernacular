import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  surfaceKey,
  type GableWallNode,
  type Point,
  type Project,
  type RoofSceneNode,
  type PorchSceneNode,
  type SurfaceRef,
} from '../../core'
import type { PorchEdge } from '../../core/model/porch'
import {
  SAMPLE_PLATE_HEIGHT_MM as PLATE,
  samplePorch,
} from '../../core/porch/porch-samples-test-support'

import { pickScene } from './pick-scene'
import { buildPorchCover } from './porch-cover-builder'
import {
  PORCH_PRECISION,
  expectMeshOnCorners,
  heightRangeOf,
  meshesDrawnWith,
  samplePorchNode,
  triangleNormals,
} from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildGableWalls } from './roof-gable-builder'
import { buildRoofTrim } from './roof-trim-builder'
import { paintOf } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const NO_PAINT: Project['paint'] = undefined
const SECOND_FLOOR_ELEVATION = 3000
const SAMPLE_PLANE_COUNT = 3
const PICK_DISTANCE_MM = 1000
const DOWN_TOLERANCE = 0.01

const build = (node: PorchSceneNode, paint: Project['paint'] = NO_PAINT): THREE.Group =>
  buildPorchCover(node, new RecordingProvider(), paint)

/** The sample porch with gable ends on its east and west edges. */
const gabledPorchNode = (): PorchSceneNode => {
  const gabled = (edge: PorchEdge): PorchEdge =>
    edge.id === 'east' || edge.id === 'west' ? { ...edge, roofEdge: 'gable' } : edge
  return samplePorchNode({ outline: samplePorch().outline.map(gabled) })
}

const roofOf = (node: PorchSceneNode): RoofSceneNode => {
  expect(node.roof).toBeDefined()
  return node.roof!
}

const ceilingMeshOf = (node: PorchSceneNode, group: THREE.Group): THREE.Mesh => {
  const ceilings = meshesDrawnWith(group, materialNameOf('trim', node.surfaces.ceiling))
  expect(ceilings).toHaveLength(1)
  return ceilings[0]!
}

const nameOf = (mesh: THREE.Mesh): string => (mesh.material as THREE.Material).name

const planeMeshesOf = (group: THREE.Group): THREE.Mesh[] =>
  meshesOf(group).filter((mesh) => nameOf(mesh).startsWith('roofing|'))

const planeMeshOf = (group: THREE.Group, surface: SurfaceRef): THREE.Mesh => {
  const found = planeMeshesOf(group).filter(
    (mesh) => surfaceKey(mesh.userData.surface as SurfaceRef) === surfaceKey(surface),
  )
  expect(found).toHaveLength(1)
  return found[0]!
}

const trimMeshesOf = (node: PorchSceneNode, group: THREE.Group): THREE.Mesh[] =>
  meshesDrawnWith(group, materialNameOf('trim', node.surfaces.trim))

/** The gable ends are the only meshes that draw with one material for each face. */
const gableMeshesOf = (group: THREE.Group): THREE.Mesh[] =>
  meshesOf(group).filter((mesh) => Array.isArray(mesh.material))

const planeAt = (point: Point, height: number): THREE.Vector3 =>
  new THREE.Vector3(point.x, height, 0 - point.y)

/** A point in the middle of the first piece that has height of a gable wall, and the plan normal of the wall. */
const middleOfGableWall = (wall: GableWallNode): { at: THREE.Vector3; normal: THREE.Vector3 } => {
  const piece = wall.pieces.find(
    (each) => each.topAtFrom !== each.bottomAtFrom || each.topAtTo !== each.bottomAtTo,
  )!
  const length = Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y)
  const along = { x: (wall.to.x - wall.from.x) / length, y: (wall.to.y - wall.from.y) / length }
  const distance = (piece.fromMm + piece.toMm) / 2
  const height = (piece.topAtFrom + piece.topAtTo + piece.bottomAtFrom + piece.bottomAtTo) / 4
  const at = planeAt(
    { x: wall.from.x + along.x * distance, y: wall.from.y + along.y * distance },
    height,
  )
  return { at, normal: planeAt({ x: along.y, y: 0 - along.x }, 0) }
}

const pickSurface = (group: THREE.Group, origin: THREE.Vector3, direction: THREE.Vector3) =>
  pickScene(new THREE.Raycaster(origin, direction), group).surface

describe('buildPorchCover', () => {
  it('builds the ceiling as one flat mesh on the ceiling outline, facing down', () => {
    const node = samplePorchNode()

    const ceiling = ceilingMeshOf(node, build(node))

    expectMeshOnCorners(
      ceiling,
      node.ceiling!.outline.map(({ x, y }) => ({ x, y, height: PLATE })),
    )
    const [lowest, highest] = heightRangeOf(ceiling)
    expect(lowest).toBeCloseTo(PLATE, PORCH_PRECISION)
    expect(highest).toBeCloseTo(PLATE, PORCH_PRECISION)
    for (const normal of triangleNormals(ceiling)) {
      expect(normal.y).toBeLessThan(0 - 1 + DOWN_TOLERANCE)
    }
  })

  it('keeps the ceiling at the plate height of its floor, whatever the floor elevation', () => {
    const node = samplePorchNode({}, SECOND_FLOOR_ELEVATION)

    const ceiling = ceilingMeshOf(node, build(node))

    expectMeshOnCorners(
      ceiling,
      node.ceiling!.outline.map(({ x, y }) => ({ x, y, height: PLATE })),
    )
  })

  it('carries the ceiling surface on the ceiling mesh', () => {
    const node = samplePorchNode()

    expect(ceilingMeshOf(node, build(node)).userData.surface).toEqual(node.surfaces.ceiling)
  })

  it('holds one mesh for each roof plane, each carrying the surface of its plane', () => {
    const node = samplePorchNode()

    const group = build(node)

    expect(planeMeshesOf(group)).toHaveLength(SAMPLE_PLANE_COUNT)
    for (const plane of roofOf(node).planes) {
      expect(plane.surface).toMatchObject({ kind: 'porch-roof', edgeId: plane.edgeId })
      expect(planeMeshOf(group, plane.surface).userData.surface).toEqual(plane.surface)
    }
  })

  it('draws each plane with its own surface when the paint has no entry for the roof', () => {
    const node = samplePorchNode()

    const group = build(node)

    for (const plane of roofOf(node).planes) {
      expect(nameOf(planeMeshOf(group, plane.surface))).toBe(
        materialNameOf('roofing', plane.surface),
      )
    }
  })

  it('draws each plane with the porch roof surface when only the whole porch roof has an entry', () => {
    const node = samplePorchNode()
    const wholeRoof: SurfaceRef = { kind: 'porch-roof', porchId: samplePorch().id }

    const group = build(node, paintOf(wholeRoof))

    for (const plane of roofOf(node).planes) {
      expect(nameOf(planeMeshOf(group, plane.surface))).toBe(materialNameOf('roofing', wholeRoof))
    }
  })

  it('holds the soffits and fascias of the roof, each carrying the trim surface', () => {
    const node = samplePorchNode()
    const expected = meshesOf(buildRoofTrim(roofOf(node), new RecordingProvider()))

    const trim = trimMeshesOf(node, build(node))

    expect(expected.length).toBeGreaterThan(0)
    expect(trim).toHaveLength(expected.length)
    for (const mesh of trim) expect(mesh.userData.surface).toEqual(node.surfaces.trim)
  })

  it('holds no gable end for a roof with no gable edge', () => {
    expect(gableMeshesOf(build(samplePorchNode()))).toHaveLength(0)
  })

  it('holds the gable ends of the east and west edges', () => {
    const node = gabledPorchNode()

    const group = build(node)
    const expected = meshesOf(buildGableWalls(roofOf(node), new RecordingProvider(), NO_PAINT))

    expect(
      roofOf(node)
        .gableWalls.map(({ edgeId }) => edgeId)
        .sort(),
    ).toEqual(['east', 'west'])
    expect(expected.length).toBeGreaterThan(0)
    expect(gableMeshesOf(group)).toHaveLength(expected.length)
  })

  it('gives a pick on either face of a gable end the trim surface', () => {
    const node = gabledPorchNode()
    const group = build(node)
    const { at, normal } = middleOfGableWall(roofOf(node).gableWalls[0]!)

    const outside = pickSurface(
      group,
      at.clone().addScaledVector(normal, PICK_DISTANCE_MM),
      normal.clone().negate(),
    )
    const inside = pickSurface(
      group,
      at.clone().addScaledVector(normal, 0 - PICK_DISTANCE_MM),
      normal.clone(),
    )

    expect(outside).toEqual(node.surfaces.trim)
    expect(inside).toEqual(node.surfaces.trim)
  })

  it('builds an empty group for a node with no roof', () => {
    const node = samplePorchNode()
    delete node.roof
    delete node.ceiling

    expect(meshesOf(build(node))).toHaveLength(0)
  })
})
