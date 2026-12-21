import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from 'react'
import type { ElementKindRegistry, SceneGraph } from '../../core'
import { computeFitViewport, planFitBounds } from './fit'
import { wasKeystrokeClaimed } from './keyboard-guard'
import { eventToCanvas, PRIMARY_BUTTON } from './plan-pointer'
import {
  panBy,
  wheelZoomFactor,
  zoomAtCursor,
  type ScreenPoint,
  type Viewport,
  type ViewportSize,
} from './viewport'

const MIDDLE_BUTTON = 1
const FIT_TO_CONTENT_KEY = 'f'

/** True when a keyboard target is a control that owns its own space/typing behavior. */
export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName))
  )
}

/** Tracks whether the spacebar is held (outside text controls); drives spacebar-drag pan. */
function useSpaceHeld(): RefObject<boolean> {
  const spaceHeld = useRef(false)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !isEditableTarget(event.target)) {
        spaceHeld.current = true
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        spaceHeld.current = false
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])
  return spaceHeld
}

/**
 * Scroll/trackpad zoom-to-cursor via a native, non-passive wheel listener, so
 * preventDefault can stop the page from scrolling/zooming while the plan zooms.
 * React's onWheel is passive by default.
 */
function useWheelZoom(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): void {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const cursor = eventToCanvas(event, canvas)
      setViewport((current) => zoomAtCursor(current, cursor, wheelZoomFactor(event.deltaY)))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [canvasRef, setViewport])
}

export interface ViewportControls {
  panning: boolean
  onPanPointerDown: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPanPointerMove: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPanPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
}

const pointDelta = (from: ScreenPoint, to: ScreenPoint): ScreenPoint => ({
  x: to.x - from.x,
  y: to.y - from.y,
})

/** A pan starts on a middle-button drag or a spacebar-held primary-button drag. */
function isPanGesture(
  event: PointerEvent<HTMLCanvasElement>,
  spaceHeld: RefObject<boolean>,
): boolean {
  return event.button === MIDDLE_BUTTON || (event.button === PRIMARY_BUTTON && spaceHeld.current)
}

/** Middle-mouse or spacebar-drag pan; the down/move handlers report whether they consumed the event. */
function usePanGesture(
  spaceHeld: RefObject<boolean>,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): ViewportControls {
  const panOrigin = useRef<ScreenPoint | null>(null)
  const [panning, setPanning] = useState(false)

  const onPanPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>): boolean => {
      if (!isPanGesture(event, spaceHeld)) {
        return false
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      panOrigin.current = eventToCanvas(event, event.currentTarget)
      setPanning(true)
      return true
    },
    [spaceHeld],
  )

  const onPanPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>): boolean => {
      const origin = panOrigin.current
      if (!origin) {
        return false
      }
      const canvasPoint = eventToCanvas(event, event.currentTarget)
      setViewport((viewport) => panBy(viewport, pointDelta(origin, canvasPoint)))
      panOrigin.current = canvasPoint
      return true
    },
    [setViewport],
  )

  const onPanPointerUp = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    if (panOrigin.current) {
      event.currentTarget.releasePointerCapture(event.pointerId)
      panOrigin.current = null
      setPanning(false)
    }
  }, [])

  return { panning, onPanPointerDown, onPanPointerMove, onPanPointerUp }
}

/**
 * Owns the browser-only camera input: spacebar-held / middle-mouse drag pan and
 * scroll/trackpad zoom-to-cursor. All the math lives in the pure viewport module
 * (`panBy`, `zoomAtCursor`, `wheelZoomFactor`); this composes the small input hooks.
 */
export function useViewportControls(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): ViewportControls {
  const spaceHeld = useSpaceHeld()
  useWheelZoom(canvasRef, setViewport)
  return usePanGesture(spaceHeld, setViewport)
}

/** The content to frame and the canvas to frame it within. */
export interface FitTarget {
  graph: SceneGraph
  kinds: ElementKindRegistry
  size: ViewportSize
}

/**
 * Pressing the fit key (snap-to-fit) frames every element of the floor within the canvas.
 *
 * An armed tool may take the same key for a verb of its own and claim the press, so
 * the fit decides only once the key press task has ended, as the second Escape rung
 * does in `use-escape-to-select.ts`, and stands down for a claimed press. A decision
 * still pending when the hook unmounts is dropped.
 */
export function useFitToContent(
  target: FitTarget,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): void {
  const { graph, kinds, size } = target
  useEffect(() => {
    const pendingTimers = new Set<ReturnType<typeof setTimeout>>()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== FIT_TO_CONTENT_KEY || isEditableTarget(event.target)) {
        return
      }
      const timer = setTimeout(() => {
        pendingTimers.delete(timer)
        if (wasKeystrokeClaimed(event)) {
          return
        }
        const bounds = planFitBounds(graph, kinds)
        if (bounds) {
          setViewport(computeFitViewport(bounds, size))
        }
      }, 0)
      pendingTimers.add(timer)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      pendingTimers.forEach(clearTimeout)
    }
  }, [graph, kinds, size, setViewport])
}
