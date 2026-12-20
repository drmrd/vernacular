import { nextOf, previousOf } from '../geometry/convex-loop-rules'
import { pointBetween } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { leftTurn, shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import { porchRoofEdge } from '../porch/porch-roof'
import { sideSpan, spanOnSide, type Stretch } from '../porch/porch-roof-pieces'
import type { RoofPoint } from '../roof/roof-body'
import { joinedCollinearLines } from '../roof/roof-line-segments'
import type { RoofLine } from '../roof/roof-lines'
import { porchFascias, porchSoffits } from './porch-eave-boards'
import type { RoofPlaneNode, RoofSceneNode } from './roof-scene-node'

/** The edge, run on over the eave at each end where the outline turns an outside corner. */
function edgeWithOverhang(porch: Porch, edge: PorchEdge, overhang: number): Stretch {
  const { outline } = porch
  const index = outline.indexOf(edge)
  const before = previousOf(outline, index, edge)
  const next = nextOf(outline, index, edge)
  const after = nextOf(outline, index + 1, next)
  const direction = unit(subtract(next.start, edge.start))
  const pastStart = leftTurn(before.start, edge.start, next.start) > 0 ? overhang : 0
  const pastEnd = leftTurn(edge.start, next.start, after.start) > 0 ? overhang : 0
  return {
    start: shift(edge.start, direction, -pastStart),
    end: shift(next.start, direction, pastEnd),
  }
}

/** Where the roof of the porch ends against a wall: along each edge with an abutting roof edge. */
function wallStretches(porch: Porch): Stretch[] {
  const overhang = porch.roof?.overhang ?? 0
  return porch.outline
    .filter((edge) => porchRoofEdge(edge).kind === 'abutting')
    .map((edge) => edgeWithOverhang(porch, edge, overhang))
}

function pointOnLine({ from, to }: RoofLine, fraction: number): RoofPoint {
  return {
    ...pointBetween(from, to, fraction),
    height: from.height + (to.height - from.height) * fraction,
  }
}

/**
 * The parts of an abutment line that lie along a wall. A body also ends on the line of a wall where
 * the porch runs on past it, and there another body of the porch carries the roof on.
 */
function partsAlongWalls(line: RoofLine, walls: readonly Stretch[]): RoofLine[] {
  const stretch = { start: line.from, end: line.to }
  const { to: length } = sideSpan(stretch)
  return walls.flatMap((wall) => {
    const span = spanOnSide(stretch, wall)
    if (span === undefined) return []
    const from = Math.max(span.from, 0)
    const to = Math.min(span.to, length)
    if (to - from <= LENGTH_TOLERANCE_MM) return []
    return [
      {
        ...line,
        from: pointOnLine(line, from / length),
        to: pointOnLine(line, to / length),
      },
    ]
  })
}

/** One plane for each outline edge, with the pieces that every body has of it. */
function planesMergedByEdge(planes: readonly RoofPlaneNode[]): RoofPlaneNode[] {
  const merged = new Map<string | undefined, RoofPlaneNode>()
  for (const plane of planes) {
    const pieces = [...(merged.get(plane.edgeId)?.pieces ?? []), ...plane.pieces]
    merged.set(plane.edgeId, { ...plane, pieces })
  }
  return [...merged.values()]
}

/**
 * The roof nodes of the bodies of one porch as one roof node. One body stays as it is, and no body
 * gives undefined.
 */
export function mergedPorchRoof(
  porch: Porch,
  nodes: readonly RoofSceneNode[],
): RoofSceneNode | undefined {
  const [first] = nodes
  if (first === undefined || nodes.length === 1) return first
  const walls = wallStretches(porch)
  return {
    ...first,
    planes: planesMergedByEdge(nodes.flatMap((node) => node.planes)),
    gableWalls: nodes.flatMap((node) => node.gableWalls),
    soffits: porchSoffits(nodes.flatMap((node) => node.soffits)),
    fascias: porchFascias(nodes.flatMap((node) => node.fascias)),
    eaveEnds: nodes.flatMap((node) => node.eaveEnds),
    lines: joinedCollinearLines(
      nodes
        .flatMap((node) => node.lines)
        .flatMap((line) => (line.kind === 'abutment' ? partsAlongWalls(line, walls) : [line])),
    ),
    footprint: nodes.flatMap((node) => node.footprint),
    edgesAboveAnotherRoof: [...new Set(nodes.flatMap((node) => node.edgesAboveAnotherRoof))],
    top: Math.max(...nodes.map((node) => node.top)),
  }
}
