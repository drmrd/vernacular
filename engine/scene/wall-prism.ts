import * as THREE from 'three'

import {
  CAP_AREA_LIMIT_MM2,
  WALL_NODE_PREFIX,
  leftNormal,
  pathEnd,
  pathStart,
  planToWorld,
  shift,
  signedArea,
  wallHeight,
  type Point,
  type SurfaceRef,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { thicknessSpanningQuad, type GeometrySection } from './geometry-utils'
import { opposingFaceNormals, withWallFaceUvs } from './surface-uvs'
import { buildSectionMesh } from './wall-surface-table'

/** The paint surface ref for one named side of a wall's long face. */
export function wallFaceRef(wallId: string, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId, side }
}

/**
 * The section of one long face of a wall, or of what goes on from that face: the left face draws
 * the interior role and the right face the exterior role, whichever of them looks out of the house.
 */
export function wallFaceSection(
  wallId: string,
  side: 'left' | 'right',
  positions: number[],
): GeometrySection {
  const role = side === 'left' ? 'interiorFace' : 'exteriorFace'
  return { role, positions, ref: wallFaceRef(wallId, side) }
}

/**
 * Builds the solid mesh for one wall from a square footprint: a prism with both
 * ends squared, which is the box the wall shell drew before junctions were
 * mitered. The square footprint comes from the centerline offset half the
 * thickness to each side; the prism builder places it in world space.
 */
export function buildWallMesh(node: WallSceneNode, materials: MaterialProvider): THREE.Mesh {
  return buildWallPrism(node, squareFootprint(node), materials)
}

/**
 * Builds the solid prism mesh for one wall from its plan-space footprint, in the
 * pinned world-space convention (ADR-0045): plan x maps to world X, plan y maps
 * to world Z, and the vertical axis is world Y. The footprint's four corners give
 * the two long faces (one per side) and the two end caps (square or along a miter
 * line); the prism rises from world Y = 0 to the wall height and is capped top and
 * base. The six sections carry the shell roles in the box's group order (the two
 * end caps, top, base, then the interior and exterior long faces), so a square
 * footprint reproduces the box and the paint refs land on the two long faces.
 */
export function buildWallPrism(
  node: WallSceneNode,
  footprint: WallFootprint,
  materials: MaterialProvider,
): THREE.Mesh {
  return buildWallSectionMesh(node, wallPrismSections(node, footprint), materials)
}

/** The sections of the solid prism of `node`, for {@link buildWallSectionMesh}. */
export function wallPrismSections(
  node: WallSceneNode,
  footprint: WallFootprint,
): GeometrySection[] {
  return prismSections(footprint, wallHeight(node), node.id.slice(WALL_NODE_PREFIX.length))
}

/** The mesh of the sections of one piece of wall, with the entity id of `node`. */
export function buildWallSectionMesh(
  node: WallSceneNode,
  sections: GeometrySection[],
  materials: MaterialProvider,
): THREE.Mesh {
  const normals = opposingFaceNormals(leftNormal(pathStart(node.path), pathEnd(node.path)))
  return buildSectionMesh(withWallFaceUvs(sections, normals, materials), materials, node.id)
}

/** The square footprint of a free-standing wall: its centerline offset half the
 *  thickness to each side, both ends squared. */
function squareFootprint(node: WallSceneNode): WallFootprint {
  const path = node.path
  const start = pathStart(path)
  const end = pathEnd(path)
  const normal = leftNormal(start, end)
  const half = node.thickness / 2
  return {
    aPlus: shift(start, normal, half),
    aMinus: shift(start, normal, -half),
    bPlus: shift(end, normal, half),
    bMinus: shift(end, normal, -half),
  }
}

/**
 * The wall-prism sections in the box's group order: the two end caps, then the top
 * and base caps (when the footprint is non-degenerate), then the `+normal` interior
 * long face (paint side 'left') and the `-normal` exterior long face (paint side
 * 'right'). Each face is wound so its normal points outward; the caps are wound from
 * the footprint's signed area so the top faces +Y and the base faces -Y. A
 * degenerate footprint drops both caps, leaving the four non-cap sections in order.
 */
function prismSections(
  footprint: WallFootprint,
  height: number,
  wallId: string,
): GeometrySection[] {
  const { aPlus, aMinus, bPlus, bMinus } = footprint
  return [
    { role: 'exteriorFace', positions: faceQuad(aMinus, aPlus, height) },
    { role: 'exteriorFace', positions: faceQuad(bPlus, bMinus, height) },
    ...capSections(footprint, height),
    wallFaceSection(wallId, 'left', faceQuad(aPlus, bPlus, height)),
    wallFaceSection(wallId, 'right', faceQuad(bMinus, aMinus, height)),
  ]
}

/**
 * The top and base cap sections wound from the footprint's signed area, or none for
 * a degenerate footprint. The axis map is orientation-preserving, so a counter-clockwise
 * perimeter (positive area) winds the top cap so its normal faces +Y; the base reverses
 * that to face -Y.
 */
function capSections(footprint: WallFootprint, height: number): GeometrySection[] {
  const { aPlus, aMinus, bPlus, bMinus } = footprint
  const perimeter: CapCorners = [aPlus, bPlus, bMinus, aMinus]
  const area = signedArea(perimeter)
  if (Math.abs(area) < CAP_AREA_LIMIT_MM2) {
    return []
  }
  const topCorners = area < 0 ? reverseCorners(perimeter) : perimeter
  const baseCorners = reverseCorners(topCorners)
  return [
    { role: 'top', positions: capQuad(topCorners, height) },
    { role: 'base', positions: capQuad(baseCorners, 0) },
  ]
}

/** A cap's four perimeter corners, ordered around its loop. */
type CapCorners = [Point, Point, Point, Point]

/** The four corners in reverse loop order, flipping the cap's winding. */
function reverseCorners([first, second, third, fourth]: CapCorners): CapCorners {
  return [fourth, third, second, first]
}

/**
 * A vertical face quad from `from` to `to`, rising from the base to `height`.
 * The outward normal is on the left of `from -> to` in plan.
 */
function faceQuad(from: Point, to: Point, height: number): number[] {
  return thicknessSpanningQuad([
    cornerWorld(to, 0),
    cornerWorld(from, 0),
    cornerWorld(from, height),
    cornerWorld(to, height),
  ])
}

/** A flat cap quad: the four footprint corners placed at one height. */
function capQuad(corners: CapCorners, height: number): number[] {
  const [first, second, third, fourth] = corners
  return thicknessSpanningQuad([
    cornerWorld(first, height),
    cornerWorld(second, height),
    cornerWorld(third, height),
    cornerWorld(fourth, height),
  ])
}

/** A plan-space corner at `height` as a world-space point through `planToWorld`. */
function cornerWorld(plan: Point, height: number): THREE.Vector3 {
  const world = planToWorld(plan, height)
  return new THREE.Vector3(world.x, world.y, world.z)
}
