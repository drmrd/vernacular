import { moveUnderlay, type MOVE_UNDERLAY, type Point, type ProjectCommand } from '../../core'

/** A rigid drag of one underlay: the press point and the grabbed underlay's model id. */
export interface UnderlayMoveDrag {
  origin: Point
  underlayId: string
}

function dragDelta(origin: Point, pointer: Point): Point {
  return { x: pointer.x - origin.x, y: pointer.y - origin.y }
}

function isZeroDelta(delta: Point): boolean {
  return delta.x === 0 && delta.y === 0
}

/** The move of the grabbed underlay with the pointer at this point: none when nothing moves. */
export function underlayMoveCommand(
  drag: UnderlayMoveDrag,
  pointer: Point,
  floorId: string,
): ProjectCommand<typeof MOVE_UNDERLAY> | undefined {
  const delta = dragDelta(drag.origin, pointer)
  if (isZeroDelta(delta)) return undefined
  return moveUnderlay(floorId, drag.underlayId, delta)
}
