import {
  dot,
  midpoint,
  pointInPolygon,
  ringEdges,
  sideAlong,
  splitEdgesAlongRing,
  subtract,
  type PlanEdge,
  type Point,
} from '../../core'

function runsWithSideOf(edge: PlanEdge, ring: readonly Point[]): boolean {
  const side = sideAlong(edge, ring)
  return side !== undefined && dot(subtract(edge.to, edge.from), subtract(side.to, side.from)) > 0
}

/**
 * The edges around what some convex pieces cover together. The pieces have one winding, so the sides
 * of two pieces that lie side by side run in opposite directions, and those of two pieces that
 * overlap run in the same one. Of two equal edges the one of the later piece is left out.
 */
export function edgesAround(pieces: readonly (readonly Point[])[]): PlanEdge[] {
  return pieces.flatMap((piece, index) =>
    pieces.reduce<readonly PlanEdge[]>((edges, other, otherIndex) => {
      const { along, apart } = splitEdgesAlongRing(edges, other)
      return [
        ...along.filter((edge) => index <= otherIndex && runsWithSideOf(edge, other)),
        ...apart.filter(({ from, to }) => !pointInPolygon(midpoint(from, to), other)),
      ]
    }, ringEdges(piece)),
  )
}
