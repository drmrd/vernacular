import { dot, subtract } from '../geometry/vector'
import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import { porchRoof, porchRoofEdge, porchRoofOn, roofEdgeKindOf } from './porch-roof'
import { porchRoofPieces, type OutlineEdge, type RoofPieceSide } from './porch-roof-pieces'
import { woundStoredPorch } from './porch-winding'

export interface PorchRoofSide {
  /**
   * The open edges under one slope, in order counterclockwise along it. The first one gives the
   * slope its id.
   */
  edgeIds: string[]
  kind: RoofEdgeKind
}

/** The roof bodies and the roof sides of a porch, from one search for its rectangles. */
export interface PorchRoofLayout {
  bodies: Roof[]
  sides: PorchRoofSide[]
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
export function openEdgesByRoofSide(
  pieces: readonly (readonly RoofPieceSide[])[],
): OutlineEdge[][] {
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
 * The roof bodies of a porch that is not convex, with the open edges of each roof side. A side along
 * open edges has the kind and the id of the first edge of its roof side, so the planes of one slope
 * share one id.
 */
function dividedRoof(porch: Porch): { bodies: Roof[]; roofSides: OutlineEdge[][] } {
  const values = porch.roof
  if (values === undefined) return { bodies: [], roofSides: [] }
  const pieces = porchRoofPieces(porch.outline)
  const roofSides = openEdgesByRoofSide(pieces)
  const bodies = pieces.map((piece) => {
    const outline = piece.map(({ start, first }) => {
      const [slopeEdge] = roofSides.find((edges) => edges.includes(first)) ?? []
      return { ...porchRoofEdge(slopeEdge ?? first), start }
    })
    return porchRoofOn(porch, values, outline)
  })
  return { bodies, roofSides }
}

/**
 * The roof sides in outline order of their first edges. An open edge that shares its slope with no
 * other edge is a roof side of its own, so each open edge of a convex porch and of a porch with no
 * roof is one. The first edge of a side gives its kind, and the porch rules hold the others to it.
 */
function roofSidesInOutlineOrder(
  porch: Porch,
  slopes: readonly (readonly OutlineEdge[])[],
): PorchRoofSide[] {
  return porch.outline
    .filter((edge) => edge.kind === 'open')
    .flatMap((edge) => {
      const slope = slopes.find((edges) => edges.some(({ id }) => id === edge.id)) ?? [edge]
      const kind = roofEdgeKindOf(edge)
      return slope[0]?.id === edge.id ? [{ edgeIds: slope.map(({ id }) => id), kind }] : []
    })
}

/** The layout of the porch as stored, the same for both windings of its outline. */
export function porchRoofLayout(stored: Porch): PorchRoofLayout {
  const porch = woundStoredPorch(stored)
  const single = porchRoof(porch)
  const { bodies, roofSides } =
    single === undefined ? dividedRoof(porch) : { bodies: [single], roofSides: [] }
  return { bodies, sides: roofSidesInOutlineOrder(porch, roofSides) }
}

/**
 * The roof bodies of a porch: none with no roof, one for a convex outline, else one for each
 * maximal rectangle of a right-angled outline, largest first, divided where a wall ends along one
 * of its sides (ADR-0281).
 */
export function porchRoofBodies(porch: Porch): Roof[] {
  return porchRoofLayout(porch).bodies
}

/** The roof sides of a porch, in outline order of their first edges. */
export function porchRoofSides(porch: Porch): PorchRoofSide[] {
  return porchRoofLayout(porch).sides
}
