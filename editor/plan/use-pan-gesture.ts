import { useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { eventToCanvas, PRIMARY_BUTTON } from './plan-pointer'
import type { CanvasPointerEvent } from './use-plan-gesture'
import { panBy, type ScreenPoint, type Viewport } from './viewport'

const MIDDLE_BUTTON = 1
const NO_BUTTONS = 0

export interface PanGesture {
  panning: boolean
  /** Whether a pointer pans now. True from its press on, before the next render. */
  isPanHeld: () => boolean
  /** Starts a pan and returns true, or returns false for a press that does not pan. */
  onPanPointerDown: (event: CanvasPointerEvent) => boolean
  /** Returns true for every move while a pan runs, and false for the move that ends it. */
  onPanPointerMove: (event: CanvasPointerEvent) => boolean
  onPanPointerUp: (event: CanvasPointerEvent) => void
  onPanPointerCancel: (event: CanvasPointerEvent) => void
  onPanLostPointerCapture: (event: CanvasPointerEvent) => void
}

interface HeldPan {
  readonly pointerId: number
  readonly origin: ScreenPoint
}

const pointDelta = (from: ScreenPoint, to: ScreenPoint): ScreenPoint => ({
  x: to.x - from.x,
  y: to.y - from.y,
})

/** A pan starts on a middle-button drag or a spacebar-held primary-button drag. */
function isPanGesture(event: CanvasPointerEvent, spaceHeld: RefObject<boolean>): boolean {
  return event.button === MIDDLE_BUTTON || (event.button === PRIMARY_BUTTON && spaceHeld.current)
}

function releaseCapture({ currentTarget, pointerId }: CanvasPointerEvent): void {
  if (currentTarget.hasPointerCapture(pointerId)) currentTarget.releasePointerCapture(pointerId)
}

/** The pan in progress. The ref answers at once, and `panning` with the next render. */
function useHeldPan() {
  const heldPan = useRef<HeldPan | null>(null)
  const [panning, setPanning] = useState(false)

  const isPanOf = (event: CanvasPointerEvent) => heldPan.current?.pointerId === event.pointerId

  const startPan = (pan: HeldPan) => {
    heldPan.current = pan
    setPanning(true)
  }

  // Leaves the capture alone: a new press of the same pointer also ends a pan here, and a
  // release at that moment would send a lost capture into the drag that the press starts.
  const endPan = (event: CanvasPointerEvent) => {
    if (!isPanOf(event)) return
    heldPan.current = null
    setPanning(false)
  }

  return { heldPan, panning, isPanOf, startPan, endPan }
}

/** Middle-mouse or spacebar-drag pan, which follows only the pointer that started it. */
export function usePanGesture(
  spaceHeld: RefObject<boolean>,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): PanGesture {
  const { heldPan, panning, isPanOf, startPan, endPan } = useHeldPan()

  const endPanAndReleaseCapture = (event: CanvasPointerEvent) => {
    if (isPanOf(event)) releaseCapture(event)
    endPan(event)
  }

  const onPanPointerDown = (event: CanvasPointerEvent): boolean => {
    if (!isPanGesture(event, spaceHeld)) return false
    const { currentTarget, pointerId } = event
    currentTarget.setPointerCapture(pointerId)
    startPan({ pointerId, origin: eventToCanvas(event, currentTarget) })
    return true
  }

  const onPanPointerMove = (event: CanvasPointerEvent): boolean => {
    if (event.buttons === NO_BUTTONS) endPanAndReleaseCapture(event)
    const pan = heldPan.current
    if (pan === null) return false
    if (isPanOf(event)) {
      const canvasPoint = eventToCanvas(event, event.currentTarget)
      setViewport((viewport) => panBy(viewport, pointDelta(pan.origin, canvasPoint)))
      heldPan.current = { ...pan, origin: canvasPoint }
    }
    return true
  }

  return {
    panning,
    isPanHeld: () => heldPan.current !== null,
    onPanPointerDown,
    onPanPointerMove,
    onPanPointerUp: endPanAndReleaseCapture,
    onPanPointerCancel: endPan,
    onPanLostPointerCapture: endPan,
  }
}
