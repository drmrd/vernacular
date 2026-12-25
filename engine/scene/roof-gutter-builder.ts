import * as THREE from 'three'

import {
  leftNormal,
  type GutterLiner,
  type RoofGutterEnd,
  type RoofGutterFloor,
  type RoofGutterParts,
  type RoofGutterSide,
  type RoofSceneNode,
} from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'
import { gutterFloorRole, gutterLiningRole } from '../materials/role-appearance'

import { limitEdgeOverlay } from './edge-overlay'
import { fanPositions, roofQuadPositions, uprightQuadPositions } from './geometry-utils'
import { endLinePositions, floorLinePositions, sideLinePositions } from './roof-gutter-drawn-lines'
import { insetGutterParts } from './roof-gutter-inset'
import { singleSurfaceMesh, type SingleSurface } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

/** One lining face of the trough of an eave edge. */
interface LiningFace extends Pick<SingleSurface, 'positions' | 'uvsFor'> {
  edgeId: string
  roleOf: (liner: GutterLiner) => SurfaceRole
  /** The edges of the face that the edge overlay draws, two points each. */
  linePositions: number[]
}

function floorFace(floor: RoofGutterFloor, parts: RoofGutterParts): LiningFace {
  const { edgeId, height, corners } = floor
  const positions = fanPositions(corners.map((corner) => ({ ...corner, height })))
  return {
    edgeId,
    roleOf: gutterFloorRole,
    positions,
    linePositions: floorLinePositions(floor, parts),
    uvsFor: (placement) => planSurfaceUvs(positions, 'up', placement),
  }
}

/** The side faces into the trough: the right-hand side of `from` to `to`. */
function sideFace(side: RoofGutterSide, parts: RoofGutterParts): LiningFace {
  const { edgeId, from, to } = side
  const positions = uprightQuadPositions(side)
  const normal = leftNormal(to, from)
  return {
    edgeId,
    roleOf: gutterLiningRole,
    positions,
    linePositions: sideLinePositions(side, parts),
    uvsFor: (placement) => wallFaceUvs(positions, normal, placement),
  }
}

/** The end keeps its corner order, so it faces into the trough as a side does. */
function endFace(end: RoofGutterEnd, parts: RoofGutterParts): LiningFace {
  const { edgeId, corners } = end
  const [first, second] = corners
  const positions = roofQuadPositions(corners)
  const normal = leftNormal(second, first)
  return {
    edgeId,
    roleOf: gutterLiningRole,
    positions,
    linePositions: endLinePositions(end, parts),
    uvsFor: (placement) => wallFaceUvs(positions, normal, placement),
  }
}

/**
 * One mesh for each floor, side, and end of the roof's gutters, in the floor group's space. Each
 * draws the look of its edge's liner until the roof has a finish for its gutter lining.
 */
export function buildRoofGutters(node: RoofSceneNode, materials: MaterialProvider): THREE.Group {
  const parts = insetGutterParts(node.gutters)
  // A provider gives every face of a finished lining the material of the first role asked for. The
  // sides go first, so an offset for the floor never lets a house wall show through the back.
  const faces = [
    ...parts.sides.map((side) => sideFace(side, parts)),
    ...parts.ends.map((end) => endFace(end, parts)),
    ...parts.floors.map((floor) => floorFace(floor, parts)),
  ]
  const group = new THREE.Group()
  for (const { edgeId, roleOf, positions, linePositions, uvsFor } of faces) {
    const role = roleOf(node.gutterLiners[edgeId]!)
    const mesh = singleSurfaceMesh({ role, positions, ref: node.gutterSurface, uvsFor }, materials)
    limitEdgeOverlay(mesh, linePositions)
    group.add(mesh)
  }
  return group
}
