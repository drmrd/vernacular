import { useEffect, useMemo, useRef, type PointerEvent, type RefObject } from 'react'
import { distance, sameElement, subtract, translatePoint, type Point } from '../../core'
import { useSceneGraph, useSelectedElements, type EditorSession } from '../../bridge'
import type { ElementHandle, HandleGesture } from '../elements/element-handles'
import { useElementEditors } from '../elements/element-editors-context'
import { DEFAULT_TOOL, type ToolId } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import {
  ownsNewestStep,
  sendMove,
  startMove,
  type HandleMove,
  type HandleTarget,
} from './handle-move'
import { eventToWorld, PRIMARY_BUTTON } from './plan-pointer'
import { useCornerSnap } from './use-outline-corners'
import type { Viewport } from './viewport'

// Larger than the painted handle, as the grab radius of a wall endpoint is.
const HANDLE_GRAB_PIXELS = 10

const ESCAPE_KEY = 'Escape'

export interface ElementHandleDeps {
  session: EditorSession
  tool: ToolId
  viewport: Viewport
  activeFloorId: string | null
}

export interface ElementHandleEditing {
  /** True when the press took a handle, so nothing else may act on it. */
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => boolean
  /** True while a handle is dragged. */
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLCanvasElement>) => void
  /** The handles to paint, in plan millimeters. */
  readonly points: readonly Point[]
  /** The element whose handles they are. Absent when no handle is on the plan. */
  readonly target: HandleTarget | undefined
}

interface HandleDrag extends HandleMove {
  readonly pointerId: number
  /** From the press to the handle, so that a press a little way off does not make the handle jump. */
  readonly grabOffset: Point
}

/** The one selected element and its handles, under Select, when its editor gives it handles. */
function useHandleTarget({ session, tool }: ElementHandleDeps): HandleTarget | undefined {
  const [ref, ...others] = useSelectedElements()
  const editors = useElementEditors()
  const graph = useSceneGraph()
  const isWholeSelection = tool === DEFAULT_TOOL && others.length === 0
  return useMemo(() => {
    const editing = isWholeSelection && ref ? editors.editor(ref.kind)?.handles : undefined
    return ref && editing && { ref, editing, handles: editing.handlesOf(session.getProject(), ref) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the project is one live object, so its scene graph tells when it changed
  }, [session, graph, editors, ref, isWholeSelection])
}

function handleNear(
  handles: readonly ElementHandle[],
  point: Point,
  toleranceMm: number,
): ElementHandle | undefined {
  const [nearest] = handles
    .map((handle) => ({ handle, gap: distance(handle.point, point) }))
    .sort((one, other) => one.gap - other.gap)
  return nearest && nearest.gap <= toleranceMm ? nearest.handle : undefined
}

/** The drag that a press starts, or nothing when the press is on no handle. */
function dragFrom(
  event: PointerEvent<HTMLCanvasElement>,
  { session, viewport }: ElementHandleDeps,
  target: HandleTarget,
): HandleDrag | undefined {
  const pressed = eventToWorld(event, viewport)
  const handle = handleNear(target.handles, pressed, HANDLE_GRAB_PIXELS / viewport.scale)
  if (handle === undefined) return undefined
  return {
    ...startMove(session, target, handle),
    pointerId: event.pointerId,
    grabOffset: subtract(handle.point, pressed),
  }
}

/** Whether the plan still shows the handle that the drag holds. */
function showsHandle(target: HandleTarget | undefined, { ref, handleId }: HandleGesture): boolean {
  return (
    target !== undefined &&
    sameElement(target.ref, ref) &&
    target.handles.some((handle) => handle.id === handleId)
  )
}

/**
 * Escape ends a drag and gives back the element as it was at the press. The listener runs in the
 * capture phase and stops the key there, so the same press does not clear the selection too.
 */
function useCancelOnEscape(dragRef: RefObject<HandleDrag | null>, cancel: () => void): void {
  const cancelRef = useRef(cancel)
  cancelRef.current = cancel
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY || dragRef.current === null) return
      event.stopImmediatePropagation()
      cancelRef.current()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [dragRef])
}

/** The drag in progress, if any, and how to take it back with any refusal that stands, which Escape does too. */
function useDragInProgress(session: EditorSession) {
  const dragRef = useRef<HandleDrag | null>(null)
  const { feedback, show } = useToolFeedback()

  function cancel(): void {
    const drag = dragRef.current
    if (drag && ownsNewestStep(session, drag)) session.undo()
    if (drag && feedback.notice !== undefined) show({})
    dragRef.current = null
  }
  useCancelOnEscape(dragRef, cancel)
  return { dragRef, cancel }
}

/**
 * Sends a move of a drag and shows why it was refused. A later move that is allowed takes the
 * refusal down. A sentence that already stands is not shown again, so a drag says it once.
 */
function useSendDragMove(session: EditorSession): (drag: HandleDrag, point: Point) => void {
  const { feedback, show } = useToolFeedback()
  return (drag, point) => {
    sendMove(session, drag, point)
    const notice = drag.refusal
    if (notice !== feedback.notice) show(notice === undefined ? {} : { notice })
  }
}

/**
 * The handles of the one selected element, for any kind whose editor defines them. Each move of a
 * drag sends the editor's command, so the 3D view follows, and the whole drag is one undo step.
 * Escape and a pointer cancel take that step back.
 */
export function useElementHandles(deps: ElementHandleDeps): ElementHandleEditing {
  const { session, viewport, activeFloorId } = deps
  const target = useHandleTarget(deps)
  const snap = useCornerSnap(activeFloorId)
  const { dragRef, cancel } = useDragInProgress(session)
  const sendDragMove = useSendDragMove(session)

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): boolean {
    const held = dragRef.current
    if (held !== null && held.pointerId !== event.pointerId && !event.isPrimary) return true
    // A primary press means that the pointer of the drag is gone and its release never arrived.
    dragRef.current = null
    if (target === undefined || event.button !== PRIMARY_BUTTON) return false
    const drag = dragFrom(event, deps, target)
    if (drag === undefined) return false
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = drag
    return true
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): boolean {
    const drag = dragRef.current
    if (drag === null) return false
    if (drag.pointerId !== event.pointerId) return true
    // A move with no button held means that the release never arrived.
    if (event.buttons === 0 || !showsHandle(target, drag.gesture)) {
      dragRef.current = null
      return false
    }
    const point = translatePoint(eventToWorld(event, viewport), drag.grabOffset)
    sendDragMove(drag, snap(point).point)
    return true
  }

  function onPointerUp(event: PointerEvent<HTMLCanvasElement>): void {
    if (dragRef.current === null || dragRef.current.pointerId !== event.pointerId) return
    event.currentTarget.releasePointerCapture(event.pointerId)
    dragRef.current = null
  }

  function onPointerCancel(event: PointerEvent<HTMLCanvasElement>): void {
    if (dragRef.current?.pointerId === event.pointerId) cancel()
  }

  const points = useMemo(() => (target?.handles ?? []).map((handle) => handle.point), [target])
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, points, target }
}
