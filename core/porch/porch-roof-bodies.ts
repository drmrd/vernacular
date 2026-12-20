import { nextOf } from '../geometry/convex-loop-rules'
import { overlapLength, spanOf } from '../geometry/rectangle-union'
import { LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { porchRoof, porchRoofEdge, porchRoofOn } from './porch-roof'
import { porchRoofPieces, type OutlineEdge, type RoofPieceSide } from './porch-roof-pieces'

export interface PorchRoofSide {
  /** The open edges that one body side lies along, in outline order. */
  edgeIds: string[]
  kind: RoofEdgeKind
}

interface Stretch {
  start: Point
  end: Point
}

/** The length of the side that the edge runs along: 0 for an edge on another line. */
function sharedLength(side: Stretch, edge: Stretch): number {
  const direction = unit(subtract(side.end, side.start))
  const liesOnLine = [edge.start, edge.end].every(
    (point) =>
      Math.abs(crossProduct(direction, subtract(point, side.start))) <= OUTLINE_TOLERANCE_MM,
  )
  if (!liesOnLine) return 0
  const alongSide = ({ start, end }: Stretch) =>
    spanOf([dot(start, direction), dot(end, direction)])
  return overlapLength(alongSide(side), alongSide(edge))
}

interface SharedEdge {
  edge: PorchEdge
  shared: number
}

function sharedEdges(side: Stretch, outline: readonly PorchEdge[]): SharedEdge[] {
  return outline.map((edge, index) => {
    const end = nextOf(outline, index, edge).start
    return { edge, shared: sharedLength(side, { start: edge.start, end }) }
  })
}

/** The edges of one line in the order that a side along them runs, counterclockwise. */
function inOrderAlongLine(edges: readonly OutlineEdge[]): OutlineEdge[] {
  return [...edges].sort((first, second) =>
    dot(subtract(first.start, second.start), subtract(first.end, first.start)),
  )
}

/**
 * The open edges of each roof side: two open edges belong to one roof side when one body side lies
 * along both.
 */
function openEdgesByRoofSide(pieces: readonly (readonly RoofPieceSide[])[]): OutlineEdge[][] {
  const roofSides = pieces
    .flat()
    .filter(({ first }) => first.kind === 'open')
    .reduce<OutlineEdge[][]>((sides, { edges }) => {
      const joined = sides.filter((side) => side.some((edge) => edges.includes(edge)))
      const apart = sides.filter((side) => !joined.includes(side))
      return [...apart, [...new Set([...joined.flat(), ...edges])]]
    }, [])
  return roofSides.map(inOrderAlongLine)
}

/**
 * The roof bodies of a porch: none with no roof, one for a convex outline, else one for each
 * maximal rectangle of a right-angled outline, largest first, divided where a wall ends along one
 * of its sides (ADR-0281). A side along open edges has the kind and the id of the first edge of its
 * roof side, so the planes of one slope share one id.
 */
export function porchRoofBodies(porch: Porch): Roof[] {
  const single = porchRoof(porch)
  if (single !== undefined) return [single]
  const values = porch.roof
  if (values === undefined) return []
  const pieces = porchRoofPieces(porch.outline)
  const roofSides = openEdgesByRoofSide(pieces)
  return pieces.map((piece) => {
    const outline = piece.map(({ start, first }) => {
      const [slopeEdge] = roofSides.find((edges) => edges.includes(first)) ?? []
      return { ...porchRoofEdge(slopeEdge ?? first), start }
    })
    return porchRoofOn(porch, values, outline)
  })
}

/** For each side of each body of an outline that is not convex, the open edges that it lies along. */
function openEdgesUnderBodySides(porch: Porch): PorchEdge[][] {
  if (porchRoof(porch) !== undefined) return []
  return porchRoofBodies(porch).flatMap(({ outline }) =>
    outline.map((side, index) =>
      sharedEdges({ start: side.start, end: nextOf(outline, index, side).start }, porch.outline)
        .filter(({ edge, shared }) => edge.kind === 'open' && shared > LENGTH_TOLERANCE_MM)
        .map(({ edge }) => edge),
    ),
  )
}

/**
 * The roof sides of a porch, in outline order: the open edges under one roof slope together, so one
 * side for each open edge of a convex porch and of a porch with no roof. The first edge of a side
 * gives its kind, and the porch rules hold the other edges to it.
 */
export function porchRoofSides(porch: Porch): PorchRoofSide[] {
  const groups = openEdgesUnderBodySides(porch)
  return porch.outline
    .filter((edge) => edge.kind === 'open')
    .flatMap((edge) => {
      // Of the bodies along one line, the widest one lies along every edge that the others do.
      const widest = groups
        .filter((group) => group.includes(edge))
        .reduce((wider, group) => (group.length > wider.length ? group : wider), [edge])
      const { kind } = porchRoofEdge(edge)
      return widest[0] === edge ? [{ edgeIds: widest.map(({ id }) => id), kind }] : []
    })
}
