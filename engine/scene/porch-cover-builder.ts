import * as THREE from 'three'

import type { PorchCeiling, PorchSceneNode, Project, SurfaceRef } from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { reversedVertexOrder } from './geometry-utils'
import { buildRoofPlanes } from './roof-builder'
import { buildGableWalls } from './roof-gable-builder'
import { buildRoofGutters } from './roof-gutter-builder'
import { buildRoofTrim } from './roof-trim-builder'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs } from './surface-uvs'
import { levelFans } from './upright-sheets'

const CEILING_ROLE: SurfaceRole = 'trim'

function ceilingMesh(
  ceiling: PorchCeiling,
  ref: SurfaceRef,
  materials: MaterialProvider,
): THREE.Mesh {
  const positions = reversedVertexOrder(levelFans(ceiling.parts, ceiling.height))
  return singleSurfaceMesh(
    {
      role: CEILING_ROLE,
      positions,
      ref,
      uvsFor: (placement) => planSurfaceUvs(positions, 'down', placement),
    },
    materials,
  )
}

/** The ceiling under the roof, the roof planes, the trim, the gable ends, and the gutter lining, in the floor group's space. */
export function buildPorchCover(
  node: PorchSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  if (node.ceiling !== undefined)
    group.add(ceilingMesh(node.ceiling, node.surfaces.ceiling, materials))
  if (node.roof !== undefined) {
    group.add(
      ...buildRoofPlanes(node.roof, materials, paint).children,
      ...buildRoofTrim(node.roof, materials).children,
      ...buildRoofGutters(node.roof, materials).children,
      ...buildGableWalls(node.roof, materials, paint).children,
    )
  }
  return group
}
