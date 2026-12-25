import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { hasInsideCorner } from '../geometry/right-angle-loop'
import { liesAlong, type Stretch } from '../geometry/stretch'
import type { PorchEdge } from '../model/porch'
import { edgeKindsForForm, type RoofForm } from '../roof/roof-form'
import { edgeEnd } from './porch-flight-span'
import { defaultRoofEdgeKind, porchRoofEdge } from './porch-roof'
import { openEdgesByRoofSide } from './porch-roof-bodies'
import { porchRoofPieces } from './porch-roof-pieces'

function meetsAttachedEdge(outline: readonly PorchEdge[], edge: PorchEdge): boolean {
  const index = outline.indexOf(edge)
  return [previousOf, nextOf].some((neighbor) => neighbor(outline, index, edge).kind === 'attached')
}

/** The open edges that share no corner with an attached edge, or all open edges when none qualify. */
function openEdgesClearOfTheHouse(outline: readonly PorchEdge[]): PorchEdge[] {
  const open = outline.filter((edge) => edge.kind === 'open')
  const clear = open.filter((edge) => !meetsAttachedEdge(outline, edge))
  return clear.length > 0 ? clear : open
}

/** The ids of the open edges on each roof side where an arm ends against the house. */
function edgeIdsOfArmEnds(edges: readonly PorchEdge[]): string[] {
  const clear = openEdgesClearOfTheHouse(edges).map(({ id }) => id)
  return openEdgesByRoofSide(porchRoofPieces(edges))
    .map((side) => side.map(({ id }) => id))
    .filter((side) => side.some((id) => !clear.includes(id)))
    .flat()
}

/** An eave on every open edge, but for a shed a gable along a roof side where an arm ends. */
function withRoofEdgeKindsOfArms(edges: readonly PorchEdge[], form: RoofForm): PorchEdge[] {
  const armEnds = form === 'shed' ? edgeIdsOfArmEnds(edges) : []
  return edges.map((edge) => ({
    ...edge,
    roofEdge: armEnds.includes(edge.id) ? 'gable' : defaultRoofEdgeKind(edge),
  }))
}

/** The edges with the roof edge kinds that a new porch of this outline and form starts with. */
export function withStartingRoofEdgeKinds(
  edges: readonly PorchEdge[],
  form: RoofForm,
): PorchEdge[] {
  if (hasInsideCorner(cornersOf(edges))) return withRoofEdgeKindsOfArms(edges, form)
  const kinds = edgeKindsForForm(edges.map(porchRoofEdge), form)
  // The fallback only satisfies noUncheckedIndexedAccess; edgeKindsForForm keys every edge.
  return edges.map((edge) => ({ ...edge, roofEdge: kinds[edge.id] ?? porchRoofEdge(edge).kind }))
}

function readsAsShed(outline: readonly PorchEdge[]): boolean {
  return outline.some(
    (edge) => edge.kind === 'open' && edge.roofEdge === 'gable' && meetsAttachedEdge(outline, edge),
  )
}

function stretchOf(outline: readonly PorchEdge[], edge: PorchEdge): Stretch {
  return { start: edge.start, end: edgeEnd(outline, edge) }
}

/** The edges whose roof edge kind is not the one that a new shed porch starts with. */
function edgesWithAChosenKind(outline: readonly PorchEdge[]): PorchEdge[] {
  const starting = withStartingRoofEdgeKinds(outline, 'shed')
  return outline.filter((edge, index) => porchRoofEdge(edge).kind !== starting[index]?.roofEdge)
}

/** The edges, with the kind of each kept edge on every open edge of its roof side. */
function withKindsKeptByRoofSide(
  edges: readonly PorchEdge[],
  kept: readonly PorchEdge[],
): PorchEdge[] {
  const roofSides = openEdgesByRoofSide(porchRoofPieces(edges))
  return edges.map((edge) => {
    const roofSide = roofSides.find((side) => side.some(({ id }) => id === edge.id))
    const keptEdge = kept.find(({ id }) => roofSide?.some((sideEdge) => sideEdge.id === id))
    return keptEdge === undefined ? edge : { ...edge, roofEdge: porchRoofEdge(keptEdge).kind }
  })
}

/** Whether each roof body of the outline has an eave and each roof side has one kind. */
function canBeRoofed(outline: readonly PorchEdge[]): boolean {
  const pieces = porchRoofPieces(outline)
  const everyBodyHasAnEave = pieces.every((piece) =>
    piece.some(({ first }) => porchRoofEdge(first).kind === 'eave'),
  )
  const everyRoofSideHasOneKind = openEdgesByRoofSide(pieces).every(
    (side) => new Set(side.map((edge) => porchRoofEdge(edge).kind)).size === 1,
  )
  return everyBodyHasAnEave && everyRoofSideHasOneKind
}

/**
 * The joined outline of a porch and an arm. When the porch had a shed roof, each open edge takes
 * the kind that a new shed porch starts with, but for an edge that lies on the line of an old one
 * whose kind the user had changed, or that is that old one moved with its id. Such an edge keeps its
 * kind and gives it to its whole roof side. When a roof body would then have no eave, or one slope
 * two kinds, the joined outline stays as it is, or takes the starting kinds when the same is true of
 * it (ADR-0323). The edges of any other porch, and a joined outline with no open edge to give an eave
 * to, stay as they are.
 */
export function withShedRoofEdgeKindsKept(
  previous: readonly PorchEdge[],
  joined: PorchEdge[],
): PorchEdge[] {
  if (!readsAsShed(previous) || joined.every(({ kind }) => kind === 'attached')) return joined
  const chosen = edgesWithAChosenKind(previous)
  const kept = joined.filter((edge) => {
    const side = stretchOf(joined, edge)
    return chosen.some((old) => old.id === edge.id || liesAlong(side, stretchOf(previous, old)))
  })
  const starting = withStartingRoofEdgeKinds(joined, 'shed').map((edge, index) =>
    edge.kind === 'attached' ? (joined[index] ?? edge) : edge,
  )
  return [withKindsKeptByRoofSide(starting, kept), joined].find(canBeRoofed) ?? starting
}
