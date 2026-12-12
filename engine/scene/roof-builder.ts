import * as THREE from 'three'

import {
  loopWorldNormal,
  planToWorld,
  surfaceDrawnAs,
  type Project,
  type RoofPlaneNode,
  type RoofPoint,
  type RoofSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX } from './geometry-utils'
import { frameSurfaceUvs } from './surface-uvs'

const ROOFING_ROLE = 'roofing'

/** Two texture-coordinate numbers (u, v) per vertex. */
const COMPONENTS_PER_UV = 2

/** The piece's corners wound so its triangles face up after `planToWorld`. */
function upwardCorners(piece: readonly RoofPoint[]): readonly RoofPoint[] {
  return loopWorldNormal([...piece], 0).y >= 0 ? piece : [...piece].reverse()
}

/** A convex piece as a triangle fan from its first corner: `corners - 2` triangles. */
function fanPositions(piece: readonly RoofPoint[]): number[] {
  const world = upwardCorners(piece).map((corner) => planToWorld(corner, corner.height))
  const positions: number[] = []
  for (let index = 1; index + 1 < world.length; index += 1) {
    for (const corner of [world[0]!, world[index]!, world[index + 1]!]) {
      positions.push(corner.x, corner.y, corner.z)
    }
  }
  return positions
}

function planeMesh(
  plane: RoofPlaneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Mesh {
  const ref = surfaceDrawnAs(paint, plane.surface, plane.fallbackSurface)
  const positions = plane.pieces.flatMap(fanPositions)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  const placement = materials.placement?.(ROOFING_ROLE, ref)
  if (placement !== undefined) {
    const uvs = frameSurfaceUvs(positions, plane.frame, placement)
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, COMPONENTS_PER_UV))
  }
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, materials.material(ROOFING_ROLE, ref))
  mesh.userData.surface = plane.surface
  return mesh
}

/** One mesh for each plane of the roof, in the floor group's space. */
export function buildRoofPlanes(
  node: RoofSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  for (const plane of node.planes) group.add(planeMesh(plane, materials, paint))
  return group
}
