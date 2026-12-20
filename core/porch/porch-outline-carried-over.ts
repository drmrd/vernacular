import { nextOf } from '../geometry/convex-loop-rules'
import { overlapLength, spanOf } from '../geometry/rectangle-union'
import { sideSpan, spanOnSide, type Stretch } from '../geometry/stretch'
import { areParallel, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract, unit } from '../geometry/vector'
import type { PorchEdge } from '../model/porch'
import type { Point } from '../model/types'

/** An old edge and a new side that it can give its id to. */
interface Match {
  readonly edge: PorchEdge
  readonly side: Stretch
  /** How far along its own direction the old edge starts, and how far along it the side starts. */
  readonly edgeFrom: number
  readonly sideFrom: number
  /** How much of the side the old edge reaches along. */
  readonly overlap: number
  readonly isOnLine: boolean
}

function matchOf(previous: readonly PorchEdge[], index: number, side: Stretch): Match[] {
  const edge = previous[index]
  if (edge === undefined) return []
  const stretch = { start: edge.start, end: nextOf(previous, index, edge).start }
  const run = subtract(stretch.end, stretch.start)
  const sideRun = subtract(side.end, side.start)
  const runsAlong =
    dot(run, sideRun) > 0 && areParallel(stretch.start, stretch.end, side.start, side.end)
  const direction = unit(sideRun)
  const reach = [stretch.start, stretch.end].map((end) => dot(subtract(end, side.start), direction))
  const overlap = overlapLength(sideSpan(side), spanOf(reach))
  if (!runsAlong || overlap <= LENGTH_TOLERANCE_MM) return []
  return [
    {
      edge,
      side,
      edgeFrom: dot(edge.start, unit(run)),
      sideFrom: dot(side.start, unit(run)),
      overlap,
      isOnLine: spanOnSide(side, stretch) !== undefined,
    },
  ]
}

/** Each match in turn takes its edge and its side, unless an earlier one has taken either. */
function firstComeMatches(matches: readonly Match[]): Match[] {
  return matches.reduce<Match[]>(
    (taken, match) =>
      taken.some(({ edge, side }) => edge === match.edge || side === match.side)
        ? taken
        : [...taken, match],
    [],
  )
}

/** The lowest `edge-<number>` ids that no old edge has. */
function* unusedEdgeIds(previous: readonly PorchEdge[]): Generator<string, never> {
  const used = new Set(previous.map(({ id }) => id))
  for (let number = 1; ; number++) {
    if (!used.has(`edge-${number}`)) yield `edge-${number}`
  }
}

/**
 * The edges of a new porch outline, edge `k` from `corners[k]`, with the ids, kinds, and roof edge
 * kinds of the old edges that they lie along. Both outlines are wound counterclockwise. The first
 * part of a split edge keeps the id, and the other parts are new edges with a copy of its roof edge
 * kind. Edges that become one take the id of the first of them, and the kinds of one against the
 * house if there is one. An old edge that no side lies along moves with its id to the parallel side
 * that it overlaps most. A new edge is open.
 */
export function porchOutlineCarriedOver(
  previous: readonly PorchEdge[],
  corners: readonly Point[],
): PorchEdge[] {
  const sides = corners.map((start, index) => ({ start, end: nextOf(corners, index, start) }))
  const matches = sides.flatMap((side) =>
    previous.flatMap((_edge, index) => matchOf(previous, index, side)),
  )
  const onLine = matches
    .filter(({ isOnLine }) => isOnLine)
    .sort((a, b) => a.edgeFrom - b.edgeFrom || a.sideFrom - b.sideFrom)
  const moved = matches
    .filter(({ side }) => !onLine.some((match) => match.side === side))
    .sort((a, b) => b.overlap - a.overlap)
  const taken = firstComeMatches([...onLine, ...moved])
  const newIds = unusedEdgeIds(previous)
  return sides.map((side) => {
    const along = onLine.filter((match) => match.side === side).map(({ edge }) => edge)
    const kept = taken.find((match) => match.side === side)?.edge
    if (kept !== undefined) {
      const onHouse = along.find(({ kind }) => kind === 'attached')
      return { ...(onHouse ?? kept), id: kept.id, start: side.start }
    }
    const roofEdge = along[0]?.roofEdge
    const added: PorchEdge = { id: newIds.next().value, start: side.start, kind: 'open' }
    return roofEdge === undefined ? added : { ...added, roofEdge }
  })
}
