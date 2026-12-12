import * as THREE from 'three'

import {
  leftNormal,
  type RoofFascia,
  type RoofSceneNode,
  type RoofSoffit,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import { COMPONENTS_PER_UV, COMPONENTS_PER_VERTEX } from './geometry-utils'
import { fanPositions } from './roof-builder'
import { quadPositions } from './roof-gable-builder'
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

function trimMesh(
  positions: number[],
  uvsFor: (placement: SurfaceImagePlacement) => number[],
  { surface, materials }: { surface: SurfaceRef; materials: MaterialProvider },
): THREE.Mesh {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  const placement = materials.placement?.(TRIM_ROLE, surface)
  if (placement !== undefined) {
    geometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(uvsFor(placement), COMPONENTS_PER_UV),
    )
  }
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, materials.material(TRIM_ROLE, surface))
  mesh.userData.surface = surface
  return mesh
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
  return trimMesh(positions, (placement) => planSurfaceUvs(positions, 'down', placement), {
    surface: node.trimSurface,
    materials,
  })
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
  return trimMesh(
    positions,
    (placement) => wallFaceUvs(positions, leftNormal(to, from), placement),
    {
      surface: node.trimSurface,
      materials,
    },
  )
}

/** One mesh for each soffit and each fascia of the roof, in the floor group's space. */
export function buildRoofTrim(node: RoofSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  for (const soffit of node.soffits) group.add(soffitMesh(soffit, node, materials))
  for (const fascia of node.fascias) group.add(fasciaMesh(fascia, node, materials))
  return group
}
