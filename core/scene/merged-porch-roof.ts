import { nextOf } from '../geometry/convex-loop-rules'
import { distance, pointBetween } from '../geometry/point'
import { spanOf, withoutSpan, type Span } from '../geometry/rectangle-union'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import type { PlacedRoofBody } from '../roof/placed-roof-bodies'
import type { RoofPoint } from '../roof/roof-body'
import { joinedCollinearLines } from '../roof/roof-line-segments'
import type { RoofLine, RoofLineKind } from '../roof/roof-lines'
import { porchGutterLiners, porchGutters } from './merged-porch-gutters'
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

/** The roof node of one placed body of a porch. */
export interface PorchBodyNode {
  placed: PlacedRoofBody
  node: RoofSceneNode
}

interface PorchBodies {
  /** The bodies that end at the wall line. */
  bases: readonly PorchBodyNode[]
  /** The bodies that carry the planes of a base on over the roof of the house. */
  runOns: readonly PorchBodyNode[]
}

/** The lines of a base; one that runs on has no abutment line, because it does not end at the wall. */
function linesOfBase(base: PorchBodyNode, { bases, runOns }: PorchBodies): RoofLine[] {
  const runsOn = runOns.some(({ placed }) => placed.runOnOf === base.placed.body.roof)
  const otherBodies = bases.filter((other) => other !== base).map(({ node }) => node)
  return base.node.lines.flatMap((line) => {
    if (line.kind !== 'abutment') return [line]
    return runsOn ? [] : partsWhereRoofEnds(line, otherBodies)
  })
}

const LINE_KINDS_BETWEEN_PLANES: ReadonlySet<RoofLineKind> = new Set([
  'hip',
  'valley',
  'ridge',
  'break',
])

function linesBetweenPlanes({ lines }: RoofSceneNode): RoofLine[] {
  return lines.filter(({ kind }) => LINE_KINDS_BETWEEN_PLANES.has(kind))
}

/**
 * One plane for each outline edge and tier, and one deck, with the pieces that every body has of
 * it. The last body with the plane gives its frame, and so the place of its finish.
 */
function planesMergedByEdgeAndTier(planes: readonly RoofPlaneNode[]): RoofPlaneNode[] {
  const merged = new Map<string, RoofPlaneNode>()
  for (const plane of planes) {
    const key = JSON.stringify([plane.edgeId, plane.tier])
    const pieces = [...(merged.get(key)?.pieces ?? []), ...plane.pieces]
    merged.set(key, { ...plane, pieces })
  }
  return [...merged.values()]
}

/**
 * The roof nodes of the bodies of one porch as one roof node. One body stays as it is, and no body
 * gives undefined. A run-on body gives only its planes, its gable walls, and the lines between its
 * planes, because its sides end inside the roof of the house.
 */
export function mergedPorchRoof(bodies: readonly PorchBodyNode[]): RoofSceneNode | undefined {
  const all = bodies.map(({ node }) => node)
  const [first] = all
  if (first === undefined || all.length === 1) return first
  const isBase = ({ placed }: PorchBodyNode): boolean => placed.runOnOf === undefined
  const bases = bodies.filter(isBase)
  const runOns = bodies.filter((body) => !isBase(body))
  const nodes = bases.map(({ node }) => node)
  const planes = planesMergedByEdgeAndTier([...runOns, ...bases].flatMap(({ node }) => node.planes))
  return {
    ...first,
    planes,
    wallCover: all.flatMap((node) => node.wallCover ?? []),
    gableWalls: all.flatMap((node) => node.gableWalls),
    soffits: porchSoffits(nodes.flatMap((node) => node.soffits)),
    fascias: porchFascias(nodes.flatMap((node) => node.fascias)),
    eaveEnds: nodes.flatMap((node) => node.eaveEnds),
    gutters: porchGutters(nodes),
    gutterLiners: porchGutterLiners(nodes),
    lines: [
      ...joinedCollinearLines(bases.flatMap((base) => linesOfBase(base, { bases, runOns }))),
      ...runOns.flatMap(({ node }) => linesBetweenPlanes(node)),
    ],
    footprint: nodes.flatMap((node) => node.footprint),
    edgesAboveAnotherRoof: [...new Set(all.flatMap((node) => node.edgesAboveAnotherRoof))],
    top: Math.max(...all.map((node) => node.top)),
  }
}
