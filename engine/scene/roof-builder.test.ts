import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  builtinSurfacePatterns,
  getEntry,
  patternTiling,
  patternTreatment,
  planToWorld,
  surfaceKey,
  type Project,
  type RoofPlaneNode,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import type {
  MaterialProvider,
  SurfaceImagePlacement,
  SurfaceRole,
} from '../materials/material-provider'

import { PhysicalMaterialProvider } from '../materials/physical-material-provider'

import { buildRoofPlanes } from './roof-builder'
import { paintOf, sampleHipRoofNode } from './roof-node-test-support'
import { frameSurfaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const HIGHEST_LOCAL_HEIGHT = 4200
const TRIANGLE_CORNERS = 3
const KEY_DIGITS = 3
const PRECISION = 5
const NO_PAINT: Project['paint'] = undefined

/** Names each material by the role and surface it was asked for, and lays tiles that differ by edge. */
class RecordingProvider implements MaterialProvider {
  private readonly materials = new Map<string, THREE.Material>()

  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material {
    const name = `${role}|${ref === undefined ? '' : surfaceKey(ref)}`
    const known = this.materials.get(name)
    if (known !== undefined) return known
    const created = new THREE.MeshBasicMaterial({ name })
    this.materials.set(name, created)
    return created
  }

  placement(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    if (role !== 'roofing' || ref?.kind !== 'roof-plane') return undefined
    const tile = ref.edgeId === undefined ? 300 : 400 + 100 * ref.edgeId.length
    return { tileSize: { width: tile, height: tile / 2 }, rotationDeg: 0, floorElevation: 0 }
  }
}

const meshOfPlane = (group: THREE.Group, plane: RoofPlaneNode): THREE.Mesh => {
  const mesh = meshesOf(group).find(
    (candidate) =>
      surfaceKey(candidate.userData.surface as SurfaceRef) === surfaceKey(plane.surface),
  )
  if (mesh === undefined) throw new Error(`no mesh for the plane of edge ${plane.edgeId}`)
  return mesh
}

const planeOf = (node: RoofSceneNode, edgeId: string): RoofPlaneNode => {
  const plane = node.planes.find((candidate) => candidate.edgeId === edgeId)
  if (plane === undefined) throw new Error(`no plane for edge ${edgeId}`)
  return plane
}

const geometryOf = (mesh: THREE.Mesh): THREE.BufferGeometry => mesh.geometry as THREE.BufferGeometry

/** The corner indexes of each triangle, whether or not the geometry is indexed. */
const trianglesOf = (mesh: THREE.Mesh): number[][] => {
  const geometry = geometryOf(mesh)
  const index = geometry.getIndex()
  const count = index === null ? geometry.getAttribute('position').count : index.count
  const corner = (position: number): number => (index === null ? position : index.getX(position))
  return Array.from({ length: count / TRIANGLE_CORNERS }, (_, triangle) =>
    Array.from({ length: TRIANGLE_CORNERS }, (_, offset) =>
      corner(triangle * TRIANGLE_CORNERS + offset),
    ),
  )
}

const vertexOf = (mesh: THREE.Mesh, corner: number): THREE.Vector3 =>
  new THREE.Vector3().fromBufferAttribute(geometryOf(mesh).getAttribute('position'), corner)

const keyOfVertex = (vertex: THREE.Vector3): string =>
  [vertex.x, vertex.y, vertex.z].map((value) => value.toFixed(KEY_DIGITS)).join(',')

const nameOf = (mesh: THREE.Mesh): string => (mesh.material as THREE.Material).name

const expectUvsFromPlacementOf = (
  group: THREE.Group,
  node: RoofSceneNode,
  placementOf: (plane: RoofPlaneNode) => SurfaceImagePlacement | undefined,
): void => {
  for (const plane of node.planes) {
    const placement = placementOf(plane)
    const mesh = meshOfPlane(group, plane)
    const positions = geometryOf(mesh).getAttribute('position').array
    const uv = geometryOf(mesh).getAttribute('uv')
    expect(placement).toBeDefined()
    expect(Array.from(uv.array)).toEqual(
      Array.from(frameSurfaceUvs(positions, plane.frame, placement!)),
    )
  }
}

const SLATE_UNIT_SIZE = 200

/** The whole roof painted in slate, and the placement its pattern gives at that unit size. */
const slatePaintOf = (
  node: RoofSceneNode,
): { paint: NonNullable<Project['paint']>; placement: SurfaceImagePlacement } => {
  const slate = getEntry(builtinSurfacePatterns, 'slate')!
  return {
    paint: {
      [surfaceKey(node.planes[0]!.fallbackSurface)]: patternTreatment(
        'slate',
        SLATE_UNIT_SIZE,
        slate.colors,
      ),
    },
    placement: {
      tileSize: patternTiling(slate.motif, SLATE_UNIT_SIZE),
      rotationDeg: 0,
      floorElevation: 0,
    },
  }
}

describe('buildRoofPlanes', () => {
  it('builds one mesh for each plane of the roof', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(node.planes.length)
  })

  it('places the corners of the pieces of each plane in the floor group space', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    for (const plane of node.planes) {
      const mesh = meshOfPlane(group, plane)
      const expected = new Set(
        plane.pieces.flat().map((corner) => {
          const world = planToWorld(corner, corner.height)
          return keyOfVertex(new THREE.Vector3(world.x, world.y, world.z))
        }),
      )
      const built = new Set(
        Array.from({ length: geometryOf(mesh).getAttribute('position').count }, (_, corner) =>
          keyOfVertex(vertexOf(mesh, corner)),
        ),
      )
      expect(built).toEqual(expected)
    }
  })

  it('triangulates each convex piece into corners minus two triangles', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    for (const plane of node.planes) {
      const expected = plane.pieces.reduce((sum, piece) => sum + piece.length - 2, 0)
      expect(trianglesOf(meshOfPlane(group, plane))).toHaveLength(expected)
    }
  })

  it('reaches a highest local height of 4200', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    const heights = meshesOf(group).flatMap((mesh) =>
      Array.from(
        { length: geometryOf(mesh).getAttribute('position').count },
        (_, corner) => vertexOf(mesh, corner).y,
      ),
    )
    expect(Math.max(...heights)).toBeCloseTo(HIGHEST_LOCAL_HEIGHT, PRECISION)
  })

  it('faces every triangle up', () => {
    const group = buildRoofPlanes(sampleHipRoofNode(), new RecordingProvider(), NO_PAINT)

    for (const mesh of meshesOf(group)) {
      for (const [a, b, c] of trianglesOf(mesh) as [number, number, number][]) {
        const origin = vertexOf(mesh, a)
        const normal = vertexOf(mesh, b).sub(origin).cross(vertexOf(mesh, c).sub(origin))
        expect(normal.y).toBeGreaterThan(0)
      }
    }
  })

  it('carries the surface of its plane on each mesh', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    expect(meshesOf(group).map((mesh) => mesh.userData.surface)).toEqual(
      node.planes.map((plane) => plane.surface),
    )
  })

  it('draws each plane with its own surface when the paint has no entry for the roof', () => {
    const node = sampleHipRoofNode()

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    for (const plane of node.planes) {
      expect(nameOf(meshOfPlane(group, plane))).toBe(`roofing|${surfaceKey(plane.surface)}`)
    }
  })

  it('draws each plane with the whole roof surface when only the whole roof has an entry', () => {
    const node = sampleHipRoofNode()
    const [first] = node.planes
    const paint = paintOf(first!.fallbackSurface)

    const group = buildRoofPlanes(node, new RecordingProvider(), paint)

    for (const plane of node.planes) {
      expect(nameOf(meshOfPlane(group, plane))).toBe(`roofing|${surfaceKey(plane.fallbackSurface)}`)
    }
  })

  it('draws a plane with its own entry in its own surface and the others in the whole roof', () => {
    const node = sampleHipRoofNode()
    const south = planeOf(node, 'south')
    const east = planeOf(node, 'east')
    const paint = paintOf(south.fallbackSurface, south.surface)

    const group = buildRoofPlanes(node, new RecordingProvider(), paint)

    expect(nameOf(meshOfPlane(group, south))).toBe(`roofing|${surfaceKey(south.surface)}`)
    expect(nameOf(meshOfPlane(group, east))).toBe(`roofing|${surfaceKey(east.fallbackSurface)}`)
  })

  it('writes texture coordinates from the frame of the plane and the placement of its surface', () => {
    const node = sampleHipRoofNode()
    const provider = new RecordingProvider()

    const group = buildRoofPlanes(node, provider, NO_PAINT)

    expectUvsFromPlacementOf(group, node, (plane) => provider.placement('roofing', plane.surface))
  })

  it('writes texture coordinates from the placement of the whole roof surface when it is drawn', () => {
    const node = sampleHipRoofNode()
    const provider = new RecordingProvider()
    const paint = paintOf(node.planes[0]!.fallbackSurface)

    const group = buildRoofPlanes(node, provider, paint)

    expectUvsFromPlacementOf(group, node, (plane) =>
      provider.placement('roofing', plane.fallbackSurface),
    )
  })

  it('writes texture coordinates at the pattern size of the whole roof surface when it is a pattern', () => {
    const node = sampleHipRoofNode()
    const { paint, placement } = slatePaintOf(node)

    const group = buildRoofPlanes(node, new PhysicalMaterialProvider({ paint }), paint)

    expectUvsFromPlacementOf(group, node, () => placement)
  })

  it('builds an empty group for a roof with no plane', () => {
    const node: RoofSceneNode = { ...sampleHipRoofNode(), planes: [] }

    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    expect(group.children).toHaveLength(0)
  })
})
