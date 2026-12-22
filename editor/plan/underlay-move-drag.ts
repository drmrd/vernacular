import {
  moveUnderlay,
  UNDERLAY_NODE_PREFIX,
  type MOVE_UNDERLAY,
  type Point,
  type ProjectCommand,
} from '../../core'
import type { DrawableUnderlay } from './draw-underlay'

export type UnderlayMoveDragState =
  | { phase: 'idle' }
  | { phase: 'dragging'; origin: Point; pointer: Point; underlayId: string }

export const IDLE_UNDERLAY_MOVE_DRAG: UnderlayMoveDragState = { phase: 'idle' }

export interface UnderlayMoveDragResult {
  state: UnderlayMoveDragState
  command?: ProjectCommand<typeof MOVE_UNDERLAY>
}

function dragDelta(origin: Point, pointer: Point): Point {
  return { x: pointer.x - origin.x, y: pointer.y - origin.y }
}

function isZeroDelta(delta: Point): boolean {
  return delta.x === 0 && delta.y === 0
}

function offsetDrawable(drawable: DrawableUnderlay, delta: Point): DrawableUnderlay {
  const { offset } = drawable.node.placement
  const movedOffset = { x: offset.x + delta.x, y: offset.y + delta.y }
  const placement = { ...drawable.node.placement, offset: movedOffset }
  return { ...drawable, node: { ...drawable.node, placement } }
}

/** A rigid drag of one underlay: the press point and the grabbed underlay's model id. */
export interface UnderlayMoveDrag {
  origin: Point
  underlayId: string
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

/** Begins a rigid drag of the underlay, carrying the grab origin and its model id. */
export function beginUnderlayMoveDrag(origin: Point, underlayId: string): UnderlayMoveDragState {
  return { phase: 'dragging', origin, pointer: origin, underlayId }
}

/** Records the current pointer of an in-progress drag so the preview can follow it. */
export function updateUnderlayMoveDrag(
  state: UnderlayMoveDragState,
  pointer: Point,
): UnderlayMoveDragState {
  if (state.phase !== 'dragging') return state
  return { ...state, pointer }
}

/**
 * Returns the underlays with the grabbed one moved to its in-progress offset. When nothing
 * moves it returns the input array itself, so the plan redraw effect sees no change.
 */
export function previewUnderlayMoveDrag(
  underlays: readonly DrawableUnderlay[],
  state: UnderlayMoveDragState,
): readonly DrawableUnderlay[] {
  if (state.phase !== 'dragging') return underlays
  const delta = dragDelta(state.origin, state.pointer)
  if (isZeroDelta(delta)) return underlays
  const grabbedNodeId = UNDERLAY_NODE_PREFIX + state.underlayId
  return underlays.map((drawable) =>
    drawable.node.id === grabbedNodeId ? offsetDrawable(drawable, delta) : drawable,
  )
}

/**
 * Ends the drag, returning to idle. A non-zero pointer delta emits a single
 * `moveUnderlay` so the whole drag is one undoable command; a zero delta (a press
 * that did not move) emits nothing.
 */
export function endUnderlayMoveDrag(
  state: UnderlayMoveDragState,
  pointer: Point,
  floorId: string,
): UnderlayMoveDragResult {
  if (state.phase !== 'dragging') return { state: IDLE_UNDERLAY_MOVE_DRAG }
  const delta = dragDelta(state.origin, pointer)
  if (isZeroDelta(delta)) return { state: IDLE_UNDERLAY_MOVE_DRAG }
  return { state: IDLE_UNDERLAY_MOVE_DRAG, command: moveUnderlay(floorId, state.underlayId, delta) }
}
