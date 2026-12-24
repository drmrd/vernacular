import { leftNormal, planToWorld, shift, type PlanEdge, type Point } from '../../core'

import { SLAB_SIDE_FACE_INSET_MM } from './geometry-utils'

/** The finished-floor datum: the slab's top sits at local world Y = 0. */
export const FLOOR_DATUM_Y = 0

/**
 * The inward unit normal of a canonical (plan counterclockwise) boundary edge:
 * the interior lies to the left, so `leftNormal` points into the slab. A
 * degenerate zero-length edge has no direction, so it stays put rather than
 * feeding `leftNormal` a divide by zero.
 */
function inwardEdgeNormal(start: Point, end: Point): Point {
  if (start.x === end.x && start.y === end.y) return { x: 0, y: 0 }
  return leftNormal(start, end)
}

/** Pushes a plan boundary point, at the given height, as a world position. */
export function pushWorldPoint(positions: number[], point: Point, height: number): void {
  const world = planToWorld(point, height)
  positions.push(world.x, world.y, world.z)
}

/** The edge moved `SLAB_SIDE_FACE_INSET_MM` along its inward normal, where its side face stands. */
export function insetEdge({ from, to }: PlanEdge): PlanEdge {
  const inward = inwardEdgeNormal(from, to)
  return {
    from: shift(from, inward, SLAB_SIDE_FACE_INSET_MM),
    to: shift(to, inward, SLAB_SIDE_FACE_INSET_MM),
  }
}

/**
 * Positions for the vertical side connecting the top and bottom caps along one edge. The side
 * face is pulled `SLAB_SIDE_FACE_INSET_MM` inboard of its boundary edge, so two
 * adjacent rooms' faces along a shared wall centerline never share a plane. Each
 * edge is offset along its own inward normal with no corner miter, since the
 * corner divergence at a sub-millimeter offset is invisible. The top and base
 * caps still reach the boundary, so the footprint is unchanged.
 */
function edgeSidePositions(edge: PlanEdge, thickness: number): number[] {
  const positions: number[] = []
  const bottomY = FLOOR_DATUM_Y - thickness
  const { from: insetStart, to: insetEnd } = insetEdge(edge)
  pushWorldPoint(positions, insetEnd, bottomY)
  pushWorldPoint(positions, insetEnd, FLOOR_DATUM_Y)
  pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
  pushWorldPoint(positions, insetStart, bottomY)
  pushWorldPoint(positions, insetEnd, bottomY)
  pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
  return positions
}

export function slabSidePositions(edges: readonly PlanEdge[], thickness: number): number[] {
  return edges.flatMap((edge) => edgeSidePositions(edge, thickness))
}

/** The foot of each side face as a line, in the direction that the winding of the face runs. */
export function slabFootLinePositions(edges: readonly PlanEdge[], thickness: number): number[] {
  const positions: number[] = []
  for (const { from, to } of edges.map(insetEdge)) {
    pushWorldPoint(positions, from, FLOOR_DATUM_Y - thickness)
    pushWorldPoint(positions, to, FLOOR_DATUM_Y - thickness)
  }
  return positions
}
