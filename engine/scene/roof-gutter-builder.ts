import * as THREE from 'three'

import {
  leftNormal,
  shift,
  type Point,
  type RoofGutterEnd,
  type RoofGutterFloor,
  type RoofGutterSide,
  type RoofPoint,
  type RoofSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import { gutterLiningRole } from '../materials/role-appearance'

import {
  type FaceCorner,
  fanPositions,
  quadPositions,
  uprightQuadPositions,
} from './geometry-utils'
import { singleSurfaceMesh, type SingleSurface } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

/** One lining face of the trough of an eave edge. */
interface LiningFace extends Pick<SingleSurface, 'positions' | 'uvsFor'> {
  edgeId: string
}

function floorFace({ edgeId, height, corners }: RoofGutterFloor): LiningFace {
  const positions = fanPositions(corners.map((corner) => ({ ...corner, height })))
  return { edgeId, positions, uvsFor: (placement) => planSurfaceUvs(positions, 'up', placement) }
}

/**
 * How far a front side or an end stands inside the trough, in millimeters. Its own plane is that of
 * the fascia, the eave end, or a wall, where its edge lines would show on the fascia and its face
 * would fight with the wall. `SLAB_SIDE_FACE_INSET_MM` is too small here: a 20 m house seen from
 * 30 m has a depth step of about 0.27 mm.
 */
const LINING_INSET_MM = 1

/**
 * The side faces into the trough: the right-hand side of `from` to `to`. A back side stays on its
 * line, where the face of the roof ends.
 */
function sideFace(side: RoofGutterSide): LiningFace {
  const { edgeId, kind, from, to } = side
  const normal = leftNormal(to, from)
  const inset = (point: Point) => shift(point, normal, LINING_INSET_MM)
  const positions = uprightQuadPositions(
    kind === 'front' ? { ...side, from: inset(from), to: inset(to) } : side,
  )
  return { edgeId, positions, uvsFor: (placement) => wallFaceUvs(positions, normal, placement) }
}

/** The end keeps its corner order, so it faces into the trough as a side does. */
function endFace({ edgeId, corners }: RoofGutterEnd): LiningFace {
  const [first, second, third, fourth] = corners
  const normal = leftNormal(second, first)
  const faceCorner = (point: RoofPoint): FaceCorner => ({
    plan: shift(point, normal, LINING_INSET_MM),
    height: point.height,
  })
  const positions = quadPositions([
    faceCorner(first),
    faceCorner(second),
    faceCorner(third),
    faceCorner(fourth),
  ])
  return { edgeId, positions, uvsFor: (placement) => wallFaceUvs(positions, normal, placement) }
}

/**
 * One mesh for each floor, side, and end of the roof's gutters, in the floor group's space. Each
 * draws the look of its edge's liner until the roof has a finish for its gutter lining.
 */
export function buildRoofGutters(node: RoofSceneNode, materials: MaterialProvider): THREE.Group {
  const { floors, sides, ends } = node.gutters
  const faces = [...floors.map(floorFace), ...sides.map(sideFace), ...ends.map(endFace)]
  const group = new THREE.Group()
  for (const { edgeId, positions, uvsFor } of faces) {
    const role = gutterLiningRole(node.gutterLiners[edgeId]!)
    group.add(singleSurfaceMesh({ role, positions, ref: node.gutterSurface, uvsFor }, materials))
  }
  return group
}
