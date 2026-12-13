import * as THREE from 'three'

import type { PorchFlight, PorchSceneNode, SurfaceRef } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { PORCH_PART_ROLES } from './porch-part-roles'
import { singleSurfaceMesh } from './single-surface-mesh'
import { prismFaces } from './upright-sheets'

function flightMesh(flight: PorchFlight, ref: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  const faces = flight.treads.map((tread) => prismFaces(tread.corners, flight.bottom, tread.top))
  // The steps keep floor-group coordinates so their UVs anchor to the plan.
  return singleSurfaceMesh(
    {
      role: PORCH_PART_ROLES.steps,
      positions: faces.flatMap((tread) => tread.positions),
      ref,
      uvsFor: (placement) => faces.flatMap((tread) => tread.uvsFor(placement)),
    },
    materials,
  )
}

/** The steps of a porch, one mesh for each flight, in the floor group's space. */
export function buildPorchSteps(node: PorchSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  for (const flight of node.flights.filter((candidate) => candidate.treads.length > 0)) {
    group.add(flightMesh(flight, node.surfaces.steps, materials))
  }
  return group
}
