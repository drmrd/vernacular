import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import type { ElementKindRegistry, SceneGraph } from '../../core'
import { computeFitViewport, planFitBounds } from './fit'
import { focusedControlOwnsKey, hasForeignModifier, wasKeystrokeClaimed } from './keyboard-guard'
import { eventToCanvas } from './plan-pointer'
import { usePanGesture, type PanGesture } from './use-pan-gesture'
import { wheelZoomFactor, zoomAtCursor, type Viewport, type ViewportSize } from './viewport'

const FIT_TO_CONTENT_KEY = 'f'

/** True for a form control, a button, or an editable element, where the fit key stands down. */
function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName))
  )
}

/**
 * Tracks whether the spacebar is held; drives spacebar-drag pan. A window that loses the focus
 * lets go, because the key release then goes elsewhere.
 */
function useSpaceHeld(): RefObject<boolean> {
  const spaceHeld = useRef(false)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // The armed tool may prevent the default of Space before this listener runs, and the hold
      // starts all the same.
      if (event.code === 'Space' && !focusedControlOwnsKey(event)) {
        spaceHeld.current = true
      }
    }
    const letGo = () => {
      spaceHeld.current = false
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') {
        return
      }
      // A focused button is pressed by the release of Space, which after a hold belongs to the pan.
      if (spaceHeld.current && event.target instanceof HTMLButtonElement) {
        event.preventDefault()
      }
      letGo()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', letGo)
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

export type ViewportControls = PanGesture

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

/** The fit key alone, also with Shift or Caps Lock. With a command modifier it is a shortcut. */
function isFitKeyPress(event: KeyboardEvent): boolean {
  if (hasForeignModifier(event)) return false
  return event.key.toLowerCase() === FIT_TO_CONTENT_KEY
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
      if (!isFitKeyPress(event) || isEditableTarget(event.target)) {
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
