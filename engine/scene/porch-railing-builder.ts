import * as THREE from 'three'

import {
  BALUSTER_WIDTH_MM,
  PORCH_BOTTOM_RAIL_CLEARANCE_MM,
  PORCH_RAIL_DEPTH_MM,
  PORCH_RAIL_WIDTH_MM,
  distance,
  leftPerp,
  planToWorld,
  shift,
  subtract,
  unit,
  type Point,
  type PorchRailingRun,
  type PorchSceneNode,
  type SurfaceRef,
} from '../../core'
import type {
  MaterialProvider,
  SurfaceImagePlacement,
  SurfaceRole,
} from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX, reversedVertexOrder } from './geometry-utils'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import { levelFan, outlineSheets, type Sheet } from './upright-sheets'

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

/** The faces of a box: its four sides, its top, and its underside. */
interface BoxFaces {
  sheets: Sheet[]
  cap: number[]
  underside: number[]
}

function boxFaces({ center, direction, along, across, bottom, top }: Box): BoxFaces {
  const side = leftPerp(direction)
  const reach = (lengthwise: number, crosswise: number): Point =>
    shift(shift(center, direction, lengthwise), side, crosswise)
  const outline = [
    reach(-along / 2, -across / 2),
    reach(along / 2, -across / 2),
    reach(along / 2, across / 2),
    reach(-along / 2, across / 2),
  ]
  return {
    sheets: outlineSheets(outline, bottom, top),
    cap: levelFan(outline, top),
    underside: reversedVertexOrder(levelFan(outline, bottom)),
  }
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
    bottom: run.top - PORCH_RAIL_WIDTH_MM,
    top: run.top,
  }
  const bottomRailBottom = run.deckTop + PORCH_BOTTOM_RAIL_CLEARANCE_MM
  const bottomRail: Box = {
    ...topRail,
    bottom: bottomRailBottom,
    top: bottomRailBottom + PORCH_RAIL_WIDTH_MM,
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

/** The positions with `origin` taken off each vertex, so the mesh keeps its precision near zero. */
function relativeTo(positions: number[], origin: THREE.Vector3): number[] {
  const components = [origin.x, origin.y, origin.z]
  return positions.map((value, index) => value - components[index % COMPONENTS_PER_VERTEX]!)
}

function facePositions({ sheets, cap, underside }: BoxFaces): number[] {
  return [...sheets.flatMap((sheet) => sheet.positions), ...cap, ...underside]
}

function faceUvs({ sheets, cap, underside }: BoxFaces, placement: SurfaceImagePlacement): number[] {
  return [
    ...sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement)),
    ...planSurfaceUvs(cap, 'up', placement),
    ...planSurfaceUvs(underside, 'down', placement),
  ]
}

function runMesh(run: PorchRailingRun, ref: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  const frame = frameOf(run)
  const faces = runBoxes(run, frame).map(boxFaces)
  const { x, y, z } = planToWorld(frame.middle, run.deckTop)
  const origin = new THREE.Vector3(x, y, z)
  const mesh = singleSurfaceMesh(
    {
      role: RAILING_ROLE,
      positions: relativeTo(faces.flatMap(facePositions), origin),
      ref,
      uvsFor: (placement) => faces.flatMap((boxFacesOfRun) => faceUvs(boxFacesOfRun, placement)),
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
