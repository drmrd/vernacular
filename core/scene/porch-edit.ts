import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds } from '../elements/project-slices'
import { withAttachedEdges } from '../porch/porch-attachment'
import { acceptedPorch } from '../porch/porch-rules'
import { isPorchPaintKey } from '../paint/porch-paint-keys'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { floorOutlineEdit } from './floor-outline-edit'

const outlineEdit = floorOutlineEdit('porches', isPorchPaintKey)

/** The porch with each edge marked from the walls, except that an edge holding a flight stays open. */
function remarked(porch: Porch, walls: Floor['walls']): Porch {
  const withFlights = new Set(porch.steps.map((steps) => steps.edgeId))
  const outline = withAttachedEdges(porch.outline, walls).map((edge) =>
    withFlights.has(edge.id) ? { ...edge, kind: 'open' as const } : edge,
  )
  return acceptedPorch({ ...porch, outline }) ?? porch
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
    const moved = outlineEdit.translate(project, ids, delta)
    return mapFloors(moved, (floor) => withRemarkedPorches(floor, named))
  },
}
