import { useCallback, useRef, type PointerEvent } from 'react'
import {
  IDLE_GESTURE,
  stepGesture,
  type GestureState,
  type PlanGestureInput,
  type PointerFacts,
} from './plan-gesture'
import { eventToCanvas } from './plan-pointer'
import { screenToWorld, type Viewport } from './viewport'

export type CanvasPointerEvent = PointerEvent<HTMLCanvasElement>

export interface PlanGestureOptions {
  viewport: Viewport
  onInput: (input: PlanGestureInput) => void
}

export interface PlanGestureHandlers {
  onPointerDown: (event: CanvasPointerEvent) => void
  onPointerMove: (event: CanvasPointerEvent) => void
  onPointerUp: (event: CanvasPointerEvent) => void
  onPointerCancel: (event: CanvasPointerEvent) => void
  onLostPointerCapture: (event: CanvasPointerEvent) => void
  /** Keeps a pointer that leaves the canvas before its press is a drag, so that its release arrives. */
  onHeldPointerLeave: (event: CanvasPointerEvent) => void
}

export interface PlanGesture extends PlanGestureHandlers {
  /** Forgets the press in progress, with no input. */
  abandon: () => void
}

function pointerFacts(
  phase: PointerFacts['phase'],
  event: CanvasPointerEvent,
  viewport: Viewport,
): PointerFacts {
  const { pointerId, button, pointerType } = event
  const canvas = eventToCanvas(event, event.currentTarget)
  return { phase, pointerId, button, pointerType, canvas, at: screenToWorld(canvas, viewport) }
}

/** Holds the pointer from the moment a press becomes a drag to the end of the drag. */
function followCapture(
  before: GestureState,
  after: GestureState,
  { currentTarget, pointerId }: CanvasPointerEvent,
): void {
  if (after?.dragging && !before?.dragging) {
    currentTarget.setPointerCapture(pointerId)
  }
  if (before?.dragging && after === IDLE_GESTURE) {
    currentTarget.releasePointerCapture(pointerId)
  }
}

/** Feeds the pointer events of the plan canvas to the gesture recognizer. */
export function usePlanGesture({ viewport, onInput }: PlanGestureOptions): PlanGesture {
  const stateRef = useRef<GestureState>(IDLE_GESTURE)

  function send(phase: PointerFacts['phase'], event: CanvasPointerEvent): void {
    const before = stateRef.current
    const { state, inputs } = stepGesture(before, pointerFacts(phase, event, viewport))
    stateRef.current = state
    followCapture(before, state, event)
    inputs.forEach((input) => onInput(input))
  }

  const abandon = useCallback(() => {
    stateRef.current = IDLE_GESTURE
  }, [])

  return {
    abandon,
    onPointerDown: (event) => send('down', event),
    onPointerMove: (event) => send('move', event),
    onPointerUp: (event) => send('up', event),
    onPointerCancel: (event) => send('cancel', event),
    onLostPointerCapture: (event) => send('lost-capture', event),
    onHeldPointerLeave: ({ currentTarget, pointerId }) => {
      if (stateRef.current?.pointerId === pointerId) currentTarget.setPointerCapture(pointerId)
    },
  }
}
