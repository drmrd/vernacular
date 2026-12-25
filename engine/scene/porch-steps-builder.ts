import * as THREE from 'three'

import {
  porchFlightSurface,
  surfaceDrawnAs,
  type PorchFlight,
  type PorchSceneNode,
  type Project,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { PORCH_MATERIAL_ROLES } from './porch-material-roles'
import { singleSurfaceMesh, type SingleSurface } from './single-surface-mesh'
import { prismFaces, sheetOf, sheetUvs, type PrismFaces, type Sheet } from './upright-sheets'

/** How one flight is drawn and picked. */
type FlightLook = Pick<SingleSurface, 'role' | 'ref' | 'pickRef'>

function flightLookOf(
  flight: PorchFlight,
  { element, surfaces }: PorchSceneNode,
  paint: Project['paint'],
): FlightLook {
  const surface = porchFlightSurface(element.id, flight.stepsId)
  return {
    role: PORCH_MATERIAL_ROLES[flight.material],
    ref: surfaceDrawnAs(paint, [surface, surfaces.steps]),
    pickRef: surface,
  }
}

/**
 * The face between the top step and the deck. A riser can be higher than the deck is thick, and
 * only an apron closes the rest, so a porch without one would show an open slit there. The steps
 * material draws front faces only, so the slit needs one sheet toward the climber and one toward
 * the porch: the ground below an upper porch looks up at it from behind.
 */
function topRiserSheets(flight: PorchFlight, node: PorchSceneNode): Sheet[] {
  const { corners, top: bottom } = flight.treads[0]!
  const top = node.levels.deckBottom
  if (node.aprons.length > 0 || bottom >= top) return []
  const near = corners[0]!
  const far = corners.at(-1)!
  return [
    sheetOf({ from: near, to: far, bottom, top }),
    sheetOf({ from: far, to: near, bottom, top }),
  ]
}

function flightFaces(flight: PorchFlight, node: PorchSceneNode): PrismFaces {
  const treads = flight.treads.map((tread) => prismFaces(tread.corners, flight.bottom, tread.top))
  const sheets = topRiserSheets(flight, node)
  // The steps keep floor-group coordinates so their UVs anchor to the plan.
  return {
    positions: [...treads, ...sheets].flatMap((faces) => faces.positions),
    uvsFor: (placement) => [
      ...treads.flatMap((tread) => tread.uvsFor(placement)),
      ...sheetUvs(sheets, placement),
    ],
  }
}

/** The steps of a porch, one mesh for each flight, in the floor group's space. */
export function buildPorchSteps(
  node: PorchSceneNode,
  materials: MaterialProvider,
  paint?: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  for (const flight of node.flights.filter((candidate) => candidate.treads.length > 0)) {
    const look = flightLookOf(flight, node, paint)
    group.add(singleSurfaceMesh({ ...look, ...flightFaces(flight, node) }, materials))
  }
  return group
}
