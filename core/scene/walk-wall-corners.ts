import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, negate, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import { isPointFootprint, squareFootprint, type WallFootprint } from '../topology/wall-footprint'
import type { GraphEdge, PlanarGraph } from '../topology/wall-graph'
import { wallJunctions } from '../topology/wall-junctions'
import { planToWorld } from './plan-to-world'
import type { WallSceneNode } from './scene-graph'
import type { PlanarPoint, WallSegment } from './walk-collision'
import { floorWallGraph } from './wall-cut-of-floor'

/** The corners of a wall as drawn, and as they are when the wall ends square at each junction. */
interface WallCorners {
  readonly drawn: WallFootprint
  readonly square: WallFootprint
}

/**
 * The parts of the drawn wall faces that reach past a junction, as collision segments. Two walls
 * draw their outside corner farther out than the round ends of their collision bodies reach, so the
 * walker would come too close to it. Each face runs on from the square corner, because a segment
 * from the junction itself would leave the face beside the corner uncovered.
 *
 * The segments have no thickness: they are the exact boundary, as the sides of furniture are.
 */
export function wallCornerSegmentsForWalk(walls: readonly WallSceneNode[]): readonly WallSegment[] {
  const { graph, thicknessByEdge } = floorWallGraph(walls)
  return wallJunctions(graph, thicknessByEdge).footprints.flatMap((drawn, index) => {
    // A wall that is one point draws no face and has no direction.
    if (isPointFootprint(drawn)) return []
    const edge = graph.edges[index] as GraphEdge
    const square = squareFootprint(graph, edge, thicknessByEdge[index] as number)
    return facesPastJunctions({ drawn, square }, edgeDirection(graph, edge))
  })
}

function edgeDirection({ vertices }: PlanarGraph, { a, b }: GraphEdge): Point {
  return unit(subtract(vertices[b] as Point, vertices[a] as Point))
}

function facesPastJunctions({ drawn, square }: WallCorners, along: Point): WallSegment[] {
  const pastStart = negate(along)
  return [
    ...facePastJunction(square.aPlus, drawn.aPlus, pastStart),
    ...facePastJunction(square.aMinus, drawn.aMinus, pastStart),
    ...facePastJunction(square.bPlus, drawn.bPlus, along),
    ...facePastJunction(square.bMinus, drawn.bMinus, along),
  ]
}

/** One face from its square corner to its drawn corner, where that lies farther `outward`. */
function facePastJunction(square: Point, drawn: Point, outward: Point): WallSegment[] {
  const reach = dot(subtract(drawn, square), outward)
  return reach > LENGTH_TOLERANCE_MM
    ? [{ start: toPlanarPoint(square), end: toPlanarPoint(drawn) }]
    : []
}

function toPlanarPoint(point: Point): PlanarPoint {
  const { x, z } = planToWorld(point, 0)
  return { x, z }
}
