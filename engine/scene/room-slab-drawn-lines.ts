import { LENGTH_TOLERANCE_MM, planToWorld, type PlanEdge, type Point } from '../../core'

import type { FaceCorner } from './geometry-utils'

type Line = readonly [FaceCorner, FaceCorner]

/** The edges of a slab that the edge overlay draws. */
export interface SlabDrawnEdges {
  /** The edges of the top cap. */
  capEdges: readonly PlanEdge[]
  /** The plan lines that the side faces stand on. */
  sideFeet: readonly PlanEdge[]
  top: number
  bottom: number
}

function levelLines(edges: readonly PlanEdge[], height: number): Line[] {
  return edges.map(({ from, to }) => [
    { plan: from, height },
    { plan: to, height },
  ])
}

/** The same text for two points at one place, whatever the rounding noise of each. */
function placeKey({ x, y }: Point): string {
  return [x, y].map((value) => Math.round(value / LENGTH_TOLERANCE_MM)).join()
}

/**
 * The ends of the side faces, less each one where the next face runs on in line. The faces are
 * inset without a miter, so two that turn a corner have ends of their own.
 */
function uprightEnds(sideFeet: readonly PlanEdge[]): Point[] {
  const endsByPlace = new Map<string, Point[]>()
  for (const end of sideFeet.flatMap(({ from, to }) => [from, to])) {
    const place = placeKey(end)
    endsByPlace.set(place, [...(endsByPlace.get(place) ?? []), end])
  }
  return [...endsByPlace.values()].filter((ends) => ends.length === 1).flat()
}

/** Two points for each line around the top cap and around the side faces. */
export function slabLinePositions({ capEdges, sideFeet, top, bottom }: SlabDrawnEdges): number[] {
  const uprights = uprightEnds(sideFeet).map(
    (plan): Line => [
      { plan, height: bottom },
      { plan, height: top },
    ],
  )
  const lines = [
    ...levelLines(capEdges, top),
    ...levelLines(sideFeet, top),
    ...levelLines(sideFeet, bottom),
    ...uprights,
  ]
  return lines.flat().flatMap(({ plan, height }) => {
    const { x, y, z } = planToWorld(plan, height)
    return [x, y, z]
  })
}
