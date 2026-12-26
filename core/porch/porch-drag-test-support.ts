import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchResized } from './porch-handles'
import { stepsAfterResize, type PorchResize } from './porch-resized-steps'

/** The porch with the outline and the flights that a drag of one handle gives it. */
function draggedBy(porch: Porch, handle: PorchResize['handle'], point: Point): Porch {
  const outline = porchResized(porch, handle, point)
  if (outline === undefined) throw new Error(`The drag of ${handle.edgeId} was refused`)
  return { ...porch, outline, steps: stepsAfterResize(porch, { handle, point, outline }) }
}

export const dragged = (porch: Porch, edgeId: string, point: Point): Porch =>
  draggedBy(porch, { kind: 'edge', edgeId }, point)

/** The porch after a drag of the corner handle that stands at `corner`. */
export function draggedCorner(porch: Porch, corner: Point, point: Point): Porch {
  const edge = porch.outline.find(({ start }) => start.x === corner.x && start.y === corner.y)
  if (edge === undefined) throw new Error(`No corner at ${corner.x}, ${corner.y}`)
  return draggedBy(porch, { kind: 'corner', edgeId: edge.id }, point)
}
