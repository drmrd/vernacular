import * as THREE from 'three'

import {
  BALUSTER_WIDTH_MM,
  PORCH_BOTTOM_RAIL_CLEARANCE_MM,
  PORCH_RAIL_DEPTH_MM,
  PORCH_RAIL_HEIGHT_MM,
  distance,
  planToWorld,
  rectangleOutline,
  shift,
  subtract,
  unit,
  type Point,
  type PorchRailingRun,
  type PorchSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { relativeTo } from './geometry-utils'
import { singleSurfaceMesh } from './single-surface-mesh'
import { prismFaces, type PrismFaces } from './upright-sheets'

const RAILING_ROLE: SurfaceRole = 'trim'

/** A box laid along `direction`, `along` long and `across` wide, between two heights. */
interface Box {
  center: Point
  direction: Point
  along: number
  across: number
  bottom: number
  top: number
}

/** The middle of a run at the deck top, the direction along it, and its length. */
interface RunFrame {
  middle: Point
  direction: Point
  length: number
}

function frameOf({ from, to }: PorchRailingRun): RunFrame {
  const length = distance(from, to)
  const direction = unit(subtract(to, from))
  return { middle: shift(from, direction, length / 2), direction, length }
}

/** The top rail, the bottom rail, and each baluster of a run. */
function runBoxes(run: PorchRailingRun, { middle, direction, length }: RunFrame): Box[] {
  const topRail: Box = {
    center: middle,
    direction,
    along: length,
    across: PORCH_RAIL_DEPTH_MM,
    bottom: run.top - PORCH_RAIL_HEIGHT_MM,
    top: run.top,
  }
  const bottomRailBottom = run.deckTop + PORCH_BOTTOM_RAIL_CLEARANCE_MM
  const bottomRail: Box = {
    ...topRail,
    bottom: bottomRailBottom,
    top: bottomRailBottom + PORCH_RAIL_HEIGHT_MM,
  }
  const balusters = run.balusters.map(
    (center): Box => ({
      center,
      direction,
      along: BALUSTER_WIDTH_MM,
      across: BALUSTER_WIDTH_MM,
      bottom: bottomRail.top,
      top: topRail.bottom,
    }),
  )
  return [topRail, bottomRail, ...balusters]
}

function boxFaces({ center, direction, along, across, bottom, top }: Box): PrismFaces {
  return prismFaces(rectangleOutline(center, direction, { along, across }), bottom, top)
}

function runMesh(run: PorchRailingRun, ref: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  const frame = frameOf(run)
  const faces = runBoxes(run, frame).map(boxFaces)
  const { x, y, z } = planToWorld(frame.middle, run.deckTop)
  const origin = new THREE.Vector3(x, y, z)
  const mesh = singleSurfaceMesh(
    {
      role: RAILING_ROLE,
      positions: relativeTo(
        faces.flatMap((box) => box.positions),
        origin,
      ),
      ref,
      uvsFor: (placement) => faces.flatMap((box) => box.uvsFor(placement)),
    },
    materials,
  )
  // The geometry sits near its own origin so float32 vertices keep their precision.
  mesh.position.copy(origin)
  return mesh
}

/** The railing of a porch, one mesh for each run, in the floor group's space. */
export function buildPorchRailing(node: PorchSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  for (const run of node.railings) {
    group.add(runMesh(run, node.surfaces.railing, materials))
  }
  return group
}
