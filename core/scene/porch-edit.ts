import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds } from '../elements/project-slices'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import { withAttachedEdges, withDefaultKindsWhereChanged } from '../porch/porch-attachment'
import { edgeEnd } from '../porch/porch-flight-span'
import { acceptedPorch } from '../porch/porch-rules'
import { isPorchPaintKey } from '../paint/porch-paint-keys'
import type { Porch, PorchEdge } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { floorOutlineEdit } from './floor-outline-edit'

const outlineEdit = floorOutlineEdit('porches', isPorchPaintKey)

/**
 * The edges marked from the walls, except that the named ones are open. An edge that changes between
 * open and attached takes the default roof edge kind.
 */
function markedExceptOpen(
  edges: readonly PorchEdge[],
  walls: Floor['walls'],
  openIds: ReadonlySet<string>,
): PorchEdge[] {
  const marked = withAttachedEdges(edges, walls).map(
    (edge): PorchEdge => (openIds.has(edge.id) ? { ...edge, kind: 'open' } : edge),
  )
  return withDefaultKindsWhereChanged(marked, edges)
}

function flightEdgeIdsOf(porch: Porch): ReadonlySet<string> {
  return new Set(porch.steps.map((flight) => flight.edgeId))
}

/**
 * The porch with each edge marked from the walls, except that an edge holding a flight stays open.
 * When the porch rules refuse the marked porch, it returns the moved porch with its old kinds.
 */
function remarked(porch: Porch, walls: Floor['walls']): Porch {
  const outline = markedExceptOpen(porch.outline, walls, flightEdgeIdsOf(porch))
  return acceptedPorch({ ...porch, outline }) ?? porch
}

/** Whether a resized edge is on the line it had, whatever its length is now. */
function staysOnItsLine(
  before: readonly PorchEdge[],
  after: readonly PorchEdge[],
  edge: PorchEdge,
): boolean {
  const stored = before.find((candidate) => candidate.id === edge.id)
  if (stored === undefined) return false
  const normal = leftNormal(stored.start, edgeEnd(before, stored))
  return [edge.start, edgeEnd(after, edge)].every(
    (end) => Math.abs(dot(subtract(end, stored.start), normal)) <= LENGTH_TOLERANCE_MM,
  )
}

/**
 * The resized outline with each edge marked from the walls, except that an open edge holding a
 * flight stays open where the resize leaves it on its line. Only a resize that brings the edge onto
 * a wall face attaches it.
 */
export function withResizedEdgesMarked(
  porch: Porch,
  resized: readonly PorchEdge[],
  walls: Floor['walls'],
): PorchEdge[] {
  const flightEdgeIds = flightEdgeIdsOf(porch)
  const heldOpen = (edge: PorchEdge) =>
    edge.kind === 'open' &&
    flightEdgeIds.has(edge.id) &&
    staysOnItsLine(porch.outline, resized, edge)
  const openIds = new Set(resized.filter(heldOpen).map((edge) => edge.id))
  return markedExceptOpen(resized, walls, openIds)
}

function withRemarkedPorches(floor: Floor, named: ReadonlySet<string>): Floor {
  const porches = floor.porches
  if (porches === undefined) {
    return floor
  }
  const marked = mapIds(porches, named, (porch) => remarked(porch, floor.walls))
  return marked === porches ? floor : { ...floor, porches: marked }
}

/** Removing and moving porches, which each floor stores. A moved porch marks its edges again. */
export const porchEdit: ElementEditFields = {
  ...outlineEdit,
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    // A porch moved with its wall is marked against the moved wall: porchKind follows wallKind.
    const moved = outlineEdit.translate(project, ids, delta)
    return mapFloors(moved, (floor) => withRemarkedPorches(floor, named))
  },
}
