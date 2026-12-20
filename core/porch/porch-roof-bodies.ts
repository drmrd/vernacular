import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { maximalRectangles } from '../geometry/maximal-rectangles'
import { overlapLength, spanOf } from '../geometry/rectangle-union'
import { LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { porchRoof, porchRoofEdge, porchRoofOn } from './porch-roof'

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

/** The outline edge that the side shares the longest stretch with, the earlier one on a tie. */
function edgeAlong(side: Stretch, outline: readonly PorchEdge[]): PorchEdge | undefined {
  const edges = sharedEdges(side, outline)
  const longest = Math.max(...edges.map(({ shared }) => shared))
  return edges.find(({ shared }) => shared >= longest - LENGTH_TOLERANCE_MM)?.edge
}

function rectangleOutline(corners: readonly Point[], outline: readonly PorchEdge[]): RoofEdge[] {
  return corners.flatMap((start, index) => {
    const edge = edgeAlong({ start, end: nextOf(corners, index, start) }, outline)
    return edge === undefined ? [] : [{ ...porchRoofEdge(edge), start }]
  })
}

/**
 * The roof bodies of a porch: none with no roof, one for a convex outline, else one for each
 * maximal rectangle of a right-angled outline, largest first (ADR-0281).
 */
export function porchRoofBodies(porch: Porch): Roof[] {
  const single = porchRoof(porch)
  if (single !== undefined) return [single]
  const values = porch.roof
  if (values === undefined) return []
  return maximalRectangles([cornersOf(porch.outline)], OUTLINE_TOLERANCE_MM).map((corners) =>
    porchRoofOn(porch, values, rectangleOutline(corners, porch.outline)),
  )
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
