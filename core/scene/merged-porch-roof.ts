import { nextOf } from '../geometry/convex-loop-rules'
import { distance, pointBetween } from '../geometry/point'
import { spanOf, withoutSpan, type Span } from '../geometry/rectangle-union'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import type { RoofPoint } from '../roof/roof-body'
import { joinedCollinearLines } from '../roof/roof-line-segments'
import type { RoofLine } from '../roof/roof-lines'
import { porchFascias, porchSoffits } from './porch-eave-boards'
import type { RoofPlaneNode, RoofSceneNode } from './roof-scene-node'

function pointOnLine({ from, to }: RoofLine, fraction: number): RoofPoint {
  return {
    ...pointBetween(from, to, fraction),
    height: from.height + (to.height - from.height) * fraction,
  }
}

/** How far along the line the point lies, or undefined for a point off it in plan or in height. */
function offsetAlong(line: RoofLine, point: RoofPoint): number | undefined {
  const direction = unit(subtract(line.to, line.from))
  const toPoint = subtract(point, line.from)
  const offset = dot(toPoint, direction)
  const { height } = pointOnLine(line, offset / distance(line.from, line.to))
  const isOnLine =
    Math.abs(crossProduct(direction, toPoint)) <= OUTLINE_TOLERANCE_MM &&
    Math.abs(point.height - height) <= OUTLINE_TOLERANCE_MM
  return isOnLine ? offset : undefined
}

/** The spans of the line that edges of the roof pieces lie along. */
function spansAlongPieces(line: RoofLine, pieces: RoofPlaneNode['pieces']): Span[] {
  return pieces.flatMap((corners) =>
    corners.flatMap((corner, index) => {
      const from = offsetAlong(line, corner)
      const to = offsetAlong(line, nextOf(corners, index, corner))
      return from === undefined || to === undefined ? [] : [spanOf([from, to])]
    }),
  )
}

/**
 * The parts of an abutment line of one body where the porch roof ends. A body also ends on the line
 * of a wall where the porch runs on past it, and there another body carries the roof on from the
 * other side of the line, at the same height.
 */
function partsWhereRoofEnds(line: RoofLine, otherBodies: readonly RoofSceneNode[]): RoofLine[] {
  const length = distance(line.from, line.to)
  const pieces = otherBodies.flatMap((node) => node.planes).flatMap((plane) => plane.pieces)
  return spansAlongPieces(line, pieces)
    .reduce<Span[]>(
      (parts, span) => parts.flatMap((part) => withoutSpan(part, span)),
      [{ from: 0, to: length }],
    )
    .map(({ from, to }) => ({
      ...line,
      from: pointOnLine(line, from / length),
      to: pointOnLine(line, to / length),
    }))
}

function linesWhereRoofEnds(node: RoofSceneNode, nodes: readonly RoofSceneNode[]): RoofLine[] {
  const otherBodies = nodes.filter((other) => other !== node)
  return node.lines.flatMap((line) =>
    line.kind === 'abutment' ? partsWhereRoofEnds(line, otherBodies) : [line],
  )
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
export function mergedPorchRoof(nodes: readonly RoofSceneNode[]): RoofSceneNode | undefined {
  const [first] = nodes
  if (first === undefined || nodes.length === 1) return first
  return {
    ...first,
    planes: planesMergedByEdge(nodes.flatMap((node) => node.planes)),
    gableWalls: nodes.flatMap((node) => node.gableWalls),
    soffits: porchSoffits(nodes.flatMap((node) => node.soffits)),
    fascias: porchFascias(nodes.flatMap((node) => node.fascias)),
    eaveEnds: nodes.flatMap((node) => node.eaveEnds),
    lines: joinedCollinearLines(nodes.flatMap((node) => linesWhereRoofEnds(node, nodes))),
    footprint: nodes.flatMap((node) => node.footprint),
    edgesAboveAnotherRoof: [...new Set(nodes.flatMap((node) => node.edgesAboveAnotherRoof))],
    top: Math.max(...nodes.map((node) => node.top)),
  }
}
