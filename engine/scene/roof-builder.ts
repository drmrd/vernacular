import * as THREE from 'three'

import { surfaceDrawnAs, type Project, type RoofPlaneNode, type RoofSceneNode } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { fanPositions } from './geometry-utils'
import { singleSurfaceMesh } from './single-surface-mesh'
import { frameSurfaceUvs } from './surface-uvs'

const ROOFING_ROLE = 'roofing'

function planeMesh(
  plane: RoofPlaneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Mesh {
  const positions = plane.pieces.flatMap(fanPositions)
  return singleSurfaceMesh(
    {
      role: ROOFING_ROLE,
      positions,
      ref: surfaceDrawnAs(paint, [plane.surface, plane.fallbackSurface]),
      pickRef: plane.surface,
      uvsFor: (placement) => frameSurfaceUvs(positions, plane.frame, placement),
    },
    materials,
  )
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
