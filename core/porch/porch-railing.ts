import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, snapPointToDerivedGrid } from '../geometry/tolerance'
import { dot, shift, subtract, unit } from '../geometry/vector'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { BALUSTER_WIDTH_MM, MAXIMUM_BALUSTER_GAP_MM } from './porch-dimensions'
import type { PorchLevels } from './porch-levels'
import { porchEdgeStations, type PorchEdgeStations } from './porch-stations'

/** One stretch of railing between two stations. */
export interface PorchRailingRun {
  edgeId: string
  from: Point
  to: Point
  deckTop: number
  top: number
  /** Baluster centers, from `from`. */
  balusters: Point[]
}

/** How far a station's support reaches along the edge: the pier or column half width. */
function supportReach(porch: Porch): number {
  const { supports } = porch
  if (supports === undefined) return 0
  return (supports.pierHeight > 0 ? supports.pierWidth : supports.columnWidth) / 2
}

function balusterCount(clearLength: number): number {
  return Math.ceil(
    (clearLength - MAXIMUM_BALUSTER_GAP_MM) / (BALUSTER_WIDTH_MM + MAXIMUM_BALUSTER_GAP_MM),
  )
}

/** Baluster centers along a run, with equal gaps at both ends and between them. */
function balusterCenters(from: Point, to: Point): Point[] {
  const length = distance(from, to)
  const count = balusterCount(length)
  const gap = (length - count * BALUSTER_WIDTH_MM) / (count + 1)
  const direction = unit(subtract(to, from))
  return Array.from({ length: count }, (_, index) =>
    snapPointToDerivedGrid(
      shift(from, direction, gap * (index + 1) + BALUSTER_WIDTH_MM * index + BALUSTER_WIDTH_MM / 2),
    ),
  )
}

/** The direction of an outline edge, which stays defined when its stations coincide or cross. */
function edgeDirection(porch: Porch, edgeId: string): Point {
  const index = porch.outline.findIndex((edge) => edge.id === edgeId)
  const edge = porch.outline[index]!
  return unit(subtract(nextOf(porch.outline, index, edge).start, edge.start))
}

function edgeRuns(
  porch: Porch,
  edge: PorchEdgeStations,
  heights: Pick<PorchRailingRun, 'deckTop' | 'top'>,
): PorchRailingRun[] {
  const { stations, atWall, flightGaps } = edge
  const reach = supportReach(porch)
  const direction = edgeDirection(porch, edge.edgeId)
  return flightGaps.flatMap((crossesFlight, index) => {
    if (crossesFlight) return []
    const first = stations[index]!
    const second = stations[index + 1]!
    const from = snapPointToDerivedGrid(shift(first, direction, atWall[index] ? 0 : reach))
    const to = snapPointToDerivedGrid(shift(second, direction, atWall[index + 1] ? 0 : -reach))
    if (dot(subtract(to, from), direction) <= LENGTH_TOLERANCE_MM) return []
    return [{ edgeId: edge.edgeId, from, to, ...heights, balusters: balusterCenters(from, to) }]
  })
}

/** The railing runs along the open edges, in outline order. None without a railing. */
export function porchRailing(porch: Porch, levels: PorchLevels): PorchRailingRun[] {
  const { railing } = porch
  if (railing === undefined) return []
  const heights = { deckTop: levels.deckTop, top: levels.deckTop + railing.height }
  return porchEdgeStations(porch).flatMap((edge) => edgeRuns(porch, edge, heights))
}
