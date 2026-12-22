import { useCallback, useRef, useState } from 'react'
import type { Point } from '../../core'
import type { PlanGestureInput } from './plan-gesture'
import {
  usePlanGesture,
  type CanvasPointerEvent,
  type PlanGestureHandlers,
} from './use-plan-gesture'
import type { Viewport } from './viewport'

const NO_BUTTONS = 0

export interface PlanDragOptions<Held> {
  viewport: Viewport
  /** What a press at this point takes hold of, or null when it is on nothing that this drag moves. */
  grab: (at: Point) => Held | null
  /** What is held once the pointer has dragged to this point, with its preview. */
  move?: (held: Held, at: Point) => Held
  /** Commits the drag. A cancel commits nothing. */
  drop: (held: Held, at: Point) => void
  /** Acts on a press that was released before it became a drag. */
  click?: (held: Held, at: Point) => void
  /** Acts on a press that the browser took back. */
  cancel?: (held: Held) => void
}

type ClaimPointer = (event: CanvasPointerEvent) => boolean

/** The pointer handlers of one drag. Each returns true when the drag has the pointer. */
export interface PlanDragHandlers {
  isHeld: () => boolean
  onPointerDown: ClaimPointer
  onPointerMove: ClaimPointer
  onPointerUp: ClaimPointer
  onPointerCancel: ClaimPointer
  onLostPointerCapture: ClaimPointer
  onHeldPointerLeave: ClaimPointer
}

export interface PlanDrag<Held> {
  /** What the press took, or null when no drag is in progress. A preview is read from here. */
  held: Held | null
  /** Changes what a press holds. It does nothing when no press holds anything. */
  update: (change: (held: Held) => Held) => void
  /** Ends the press with no commit. */
  letGo: () => void
  handlers: PlanDragHandlers
}

/** What a drag holds, for the next render and for an event that comes before it. */
function useHeld<Held>() {
  const [held, setHeld] = useState<Held | null>(null)
  const heldRef = useRef<Held | null>(null)
  const hold = useCallback((next: Held | null) => {
    heldRef.current = next
    setHeld(next)
  }, [])
  const update = useCallback(
    (change: (current: Held) => Held) => {
      if (heldRef.current !== null) hold(change(heldRef.current))
    },
    [hold],
  )
  return { held, heldRef, hold, update }
}

/** The gesture's handlers, reporting whether the drag has the pointer. */
function claimingHandlers(gesture: PlanGestureHandlers, isHeld: () => boolean): PlanDragHandlers {
  const whileHeld =
    (handle: (event: CanvasPointerEvent) => void): ClaimPointer =>
    (event) => {
      if (!isHeld()) return false
      handle(event)
      return true
    }
  return {
    isHeld,
    onPointerDown: (event) => {
      gesture.onPointerDown(event)
      return isHeld()
    },
    // A move with no button down means that the release never arrived, so the press is over.
    onPointerMove: whileHeld((event) =>
      event.buttons === NO_BUTTONS ? gesture.onPointerCancel(event) : gesture.onPointerMove(event),
    ),
    onPointerUp: whileHeld(gesture.onPointerUp),
    onPointerCancel: whileHeld(gesture.onPointerCancel),
    onLostPointerCapture: whileHeld(gesture.onLostPointerCapture),
    onHeldPointerLeave: whileHeld(gesture.onHeldPointerLeave),
  }
}

/** One drag on the plan. It says what a press takes, how a move previews, and what a release commits. */
export function usePlanDrag<Held>(options: PlanDragOptions<Held>): PlanDrag<Held> {
  const { viewport, grab, move, drop, click, cancel } = options
  const { held, heldRef, hold, update } = useHeld<Held>()
  const gesture = usePlanGesture({ viewport, onInput })
  const { abandon } = gesture

  function onInput(input: PlanGestureInput): void {
    const current = input.type === 'press' ? grab(input.at) : heldRef.current
    if (current === null) return abandon()
    if (input.type === 'press') return hold(current)
    if (input.type === 'drag') return hold(move ? move(current, input.at) : current)
    hold(null)
    end(input, current)
  }

  function end(input: PlanGestureInput, current: Held): void {
    if (input.type === 'release') (input.dragged ? drop : click)?.(current, input.at)
    if (input.type === 'cancel') cancel?.(current)
  }

  const letGo = useCallback(() => {
    abandon()
    hold(null)
  }, [abandon, hold])

  return {
    held,
    update,
    letGo,
    handlers: claimingHandlers(gesture, () => heldRef.current !== null),
  }
}
