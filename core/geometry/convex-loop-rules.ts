import { requireRule } from '../model/require-rule'
import type { Point } from '../model/types'
import { distance } from './point'
import { polygonArea } from './polygon'
import { FULL_TURN_TOLERANCE_RAD, onOneLine } from './tolerance'
import { dot, leftPerp, subtract } from './vector'

export const MINIMUM_LOOP_EDGES = 3
export const MINIMUM_LOOP_EDGE_LENGTH_MM = 1

/** The turning angles of a loop that goes around once add up to one full turn. */
const FULL_TURN_RAD = 2 * Math.PI

export interface LoopEdge {
  id: string
  start: Point
}

export interface WoundLoop<E extends LoopEdge> {
  edges: E[]
  reversed: boolean
}

export function nextOf<T extends object>(items: readonly T[], index: number, current: T): T {
  // The wrap-around index is in bounds for any item that has an index; the ??
  // only satisfies noUncheckedIndexedAccess and never runs.
  return items[(index + 1) % items.length] ?? current
}

export function previousOf<T extends object>(items: readonly T[], index: number, current: T): T {
  // The wrap-around index is in bounds for any item that has an index; the ?? only satisfies
  // noUncheckedIndexedAccess and never runs.
  return items[(index + items.length - 1) % items.length] ?? current
}

/** The loop's corners in loop order. */
export function cornersOf(edges: readonly LoopEdge[]): Point[] {
  return edges.map((edge) => edge.start)
}

/** Reversing the loop keeps each edge's id and kind and gives it the start of the edge after it. */
function reversedLoop<E extends LoopEdge>(edges: readonly E[]): E[] {
  return edges
    .map((edge, index) => ({ ...edge, start: nextOf(edges, index, edge).start }))
    .reverse()
}

function capitalized(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/** Throws an Error unless the loop has enough finite corners, unique edge ids, and no short edge. */
export function checkLoopShape(edges: readonly LoopEdge[], owner: string): void {
  requireRule(
    edges.length >= MINIMUM_LOOP_EDGES,
    'loop/minimum-edges',
    `A ${owner} needs at least three edges`,
  )
  requireRule(
    edges.every((edge) => Number.isFinite(edge.start.x) && Number.isFinite(edge.start.y)),
    'loop/finite-corners',
    `Every ${owner} corner must be a finite point`,
  )
  requireRule(
    new Set(edges.map((edge) => edge.id)).size === edges.length,
    'loop/unique-edge-ids',
    `${capitalized(owner)} edge ids must be unique within a ${owner}`,
  )
  const corners = cornersOf(edges)
  requireRule(
    corners.every(
      (corner, index) =>
        distance(corner, nextOf(corners, index, corner)) >= MINIMUM_LOOP_EDGE_LENGTH_MM,
    ),
    'loop/edge-length',
    `Every ${owner} edge must be at least ${MINIMUM_LOOP_EDGE_LENGTH_MM} mm long`,
  )
}

/** Whether the corner lies within tolerance of the infinite line through its two neighbors. */
export function cornerOnNeighborLine(before: Point, corner: Point, after: Point): boolean {
  // A zero-length segment at the corner asks whether the corner is within tolerance of the line
  // through its neighbors.
  return onOneLine(corner, corner, before, after)
}

/** Whether the loop, wound counterclockwise, turns left at every corner and goes around once. */
export function isStrictlyConvex(edges: readonly LoopEdge[]): boolean {
  const corners = cornersOf(edges)
  const turns = corners.map((corner, index) => {
    const next = nextOf(corners, index, corner)
    const after = nextOf(corners, index + 1, next)
    const vector = subtract(next, corner)
    const following = subtract(after, next)
    return {
      cross: dot(leftPerp(vector), following),
      along: dot(vector, following),
      onLine: cornerOnNeighborLine(corner, next, after),
    }
  })
  const turning = turns.reduce((sum, turn) => sum + Math.atan2(turn.cross, turn.along), 0)
  return (
    turns.every((turn) => turn.cross > 0 && !turn.onLine) &&
    Math.abs(turning - FULL_TURN_RAD) <= FULL_TURN_TOLERANCE_RAD
  )
}

function checkConvex(edges: readonly LoopEdge[], owner: string): void {
  requireRule(
    isStrictlyConvex(edges),
    'loop/convex',
    `A ${owner} outline must be strictly convex and go around once`,
  )
}

/** The loop wound counterclockwise by its signed area alone, with no shape or convexity check. */
export function woundByArea<E extends LoopEdge>(edges: readonly E[]): WoundLoop<E> {
  const reversed = polygonArea(cornersOf(edges)) < 0
  return { edges: reversed ? reversedLoop(edges) : [...edges], reversed }
}

/** The loop wound counterclockwise. Throws an Error that names the broken rule and the owner. */
export function woundConvexLoop<E extends LoopEdge>(
  edges: readonly E[],
  owner: string,
): WoundLoop<E> {
  checkLoopShape(edges, owner)
  const wound = woundByArea(edges)
  checkConvex(wound.edges, owner)
  return wound
}
