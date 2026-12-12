import * as THREE from 'three'

import { leftNormal, type RoofFascia, type RoofSceneNode, type RoofSoffit } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX, fanPositions, quadPositions } from './geometry-utils'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

const TRIM_ROLE = 'trim'

/** The vertices in reverse order, which reverses every triangle and so flips the side it faces. */
function reversedVertexOrder(positions: number[]): number[] {
  const reversed: number[] = []
  for (
    let start = positions.length - COMPONENTS_PER_VERTEX;
    start >= 0;
    start -= COMPONENTS_PER_VERTEX
  ) {
    reversed.push(...positions.slice(start, start + COMPONENTS_PER_VERTEX))
  }
  return reversed
}

function soffitMesh(
  soffit: RoofSoffit,
  node: RoofSceneNode,
  materials: MaterialProvider,
): THREE.Mesh {
  const facingUp = fanPositions(
    soffit.corners.map((corner) => ({ ...corner, height: soffit.height })),
  )
  const positions = reversedVertexOrder(facingUp)
  return singleSurfaceMesh(
    {
      role: TRIM_ROLE,
      positions,
      ref: node.trimSurface,
      uvsFor: (placement) => planSurfaceUvs(positions, 'down', placement),
    },
    materials,
  )
}

/** The fascia faces out of the roof outline: the right-hand side of `from` to `to`. */
function fasciaMesh(
  fascia: RoofFascia,
  node: RoofSceneNode,
  materials: MaterialProvider,
): THREE.Mesh {
  const { from, to, bottom, top } = fascia
  const positions = quadPositions([
    { plan: from, height: bottom },
    { plan: to, height: bottom },
    { plan: to, height: top },
    { plan: from, height: top },
  ])
  return singleSurfaceMesh(
    {
      role: TRIM_ROLE,
      positions,
      ref: node.trimSurface,
      uvsFor: (placement) => wallFaceUvs(positions, leftNormal(to, from), placement),
    },
    materials,
  )
}

/** One mesh for each soffit and each fascia of the roof, in the floor group's space. */
export function buildRoofTrim(node: RoofSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  for (const soffit of node.soffits) group.add(soffitMesh(soffit, node, materials))
  for (const fascia of node.fascias) group.add(fasciaMesh(fascia, node, materials))
  return group
}
