import type { Point } from '../../core'
import type { ScreenPoint } from './viewport'
import { pressBecameDrag } from './wall-press-gesture'

/** What one pointer event says, free of the DOM. */
export interface PointerFacts {
  phase: 'down' | 'move' | 'up' | 'cancel' | 'lost-capture'
  pointerId: number
  button: number
  pointerType: string
  /** Where the pointer is, in canvas CSS pixels. The drag threshold is measured here. */
  canvas: ScreenPoint
  /** Where the pointer is, in plan millimeters. */
  at: Point
}

export type PlanGestureInput =
  | { type: 'move'; at: Point }
  | { type: 'press'; at: Point }
  | { type: 'drag'; from: Point; at: Point }
  | { type: 'release'; at: Point; dragged: boolean }
  | { type: 'cancel'; cause: 'pointer-cancel' }

/** The press in progress, or null when no pointer is held. */
export type GestureState = {
  readonly canvas: ScreenPoint
  readonly from: Point
  readonly pointerType: string
  readonly dragging: boolean
} | null

export interface GestureStep {
  state: GestureState
  inputs: readonly PlanGestureInput[]
}

export const IDLE_GESTURE: GestureState = null

type HeldPress = NonNullable<GestureState>

function stepIdle(facts: PointerFacts): GestureStep {
  const { phase, pointerType, canvas, at } = facts
  if (phase === 'down') {
    const press = { canvas, from: at, pointerType, dragging: false }
    return { state: press, inputs: [{ type: 'press', at }] }
  }
  return { state: IDLE_GESTURE, inputs: phase === 'move' ? [{ type: 'move', at }] : [] }
}

function stepHeld(press: HeldPress, facts: PointerFacts): GestureStep {
  const { phase, canvas, at } = facts
  const dragging = press.dragging || pressBecameDrag(press.canvas, canvas, press.pointerType)
  if (phase === 'up') {
    return { state: IDLE_GESTURE, inputs: [{ type: 'release', at, dragged: dragging }] }
  }
  return {
    state: { ...press, dragging },
    inputs: dragging ? [{ type: 'drag', from: press.from, at }] : [],
  }
}

/**
 * Turns pointer events into the inputs of a plan gesture: a press that stays under the drag
 * threshold of its pointer type releases as a click, and one that reaches it is a drag until its
 * release.
 */
export function stepGesture(state: GestureState, facts: PointerFacts): GestureStep {
  return state === null ? stepIdle(facts) : stepHeld(state, facts)
}
