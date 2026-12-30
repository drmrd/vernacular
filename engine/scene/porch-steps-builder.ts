import * as THREE from 'three'

import {
  flightBlocks,
  porchFlightSurface,
  surfaceDrawnAs,
  type PorchFlight,
  type PorchSceneNode,
  type Project,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { cheekWallFaces } from './cheek-wall-faces'
import type { UprightQuad } from './geometry-utils'
import { PORCH_MATERIAL_ROLES } from './porch-material-roles'
import { singleSurfaceMesh, type SurfaceLook } from './single-surface-mesh'
import { prismFaces, sheetOf, sheetUvs, type PrismFaces, type Sheet } from './upright-sheets'

function flightLookOf(
  flight: PorchFlight,
  { element, surfaces }: PorchSceneNode,
  paint: Project['paint'],
): SurfaceLook {
  const surface = porchFlightSurface(element.id, flight.stepsId)
  return {
    role: PORCH_MATERIAL_ROLES[flight.material],
    ref: surfaceDrawnAs(paint, [surface, surfaces.steps]),
    pickRef: surface,
  }
}

/** One stretch of the deck side of a flight, and the height of the step or the wall there. */
type DeckSideStretch = Pick<UprightQuad, 'from' | 'to' | 'bottom'>

/** The top step between the cheek walls, then each cheek wall. */
function deckSideOf({ treads, cheekWalls }: PorchFlight): DeckSideStretch[] {
  const { corners, top } = treads[0]!
  return [
    { from: corners[0]!, to: corners.at(-1)!, bottom: top },
    ...cheekWalls.map(({ startFace, endFace }) => {
      const [from, to] = [startFace[0]!, endFace[0]!]
      return { from, to, bottom: from.height }
    }),
  ]
}

/**
 * The faces that close the gap from the top step, and from each cheek wall that ends lower than the
 * deck, up to the deck. A riser can be higher than the deck is thick, and only an apron closes the
 * rest, so a porch without one would show an open slit there. The steps material draws front faces
 * only, so the slit needs one sheet toward the climber and one toward the porch: the ground below
 * an upper porch looks up at it from behind.
 */
function topRiserSheets(flight: PorchFlight, node: PorchSceneNode): Sheet[] {
  if (node.aprons.length > 0) return []
  const top = node.levels.deckBottom
  return deckSideOf(flight)
    .filter(({ bottom }) => bottom < top)
    .flatMap(({ from, to, bottom }) => [
      sheetOf({ from, to, bottom, top }),
      sheetOf({ from: to, to: from, bottom, top }),
    ])
}

function flightFaces(flight: PorchFlight, node: PorchSceneNode): PrismFaces {
  const blocks = flightBlocks(flight).map(({ footprint, bottom, top }) =>
    prismFaces(footprint, bottom, top),
  )
  const solids = [...blocks, ...flight.cheekWalls.map(cheekWallFaces)]
  const sheets = topRiserSheets(flight, node)
  // The steps keep floor-group coordinates so their UVs anchor to the plan.
  return {
    positions: [...solids, ...sheets].flatMap((faces) => faces.positions),
    uvsFor: (placement) => [
      ...solids.flatMap((solid) => solid.uvsFor(placement)),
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
