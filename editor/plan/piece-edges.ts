import { ringEdges, splitEdgesAlongRing, type PlanEdge, type Point } from '../../core'

/** The edges around some convex pieces, less those between two pieces that lie side by side. */
export function edgesAround(pieces: readonly (readonly Point[])[]): PlanEdge[] {
  return pieces.flatMap((piece) =>
    pieces
      .filter((other) => other !== piece)
      .reduce<
        readonly PlanEdge[]
      >((edges, other) => splitEdgesAlongRing(edges, other).apart, ringEdges(piece)),
  )
}
