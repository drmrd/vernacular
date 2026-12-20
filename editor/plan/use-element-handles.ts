import { useEffect, useMemo, useRef, type PointerEvent, type RefObject } from 'react'
import {
  distance,
  LENGTH_TOLERANCE_MM,
  sameElement,
  subtract,
  translatePoint,
  type Command,
  type ElementRef,
  type Point,
  type SceneGraph,
} from '../../core'
import { useSceneGraph, useSelectedElements, type EditorSession } from '../../bridge'
import type { ElementHandle, ElementHandles, HandleGesture } from '../elements/element-handles'
import { useElementEditors } from '../elements/element-editors-context'
import { DEFAULT_TOOL, type ToolId } from '../tools/active-tool-context'
import { eventToWorld, PRIMARY_BUTTON } from './plan-pointer'
import { useCornerSnap } from './use-rectangle-corners'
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
}

interface HandleTarget {
  readonly ref: ElementRef
  readonly editing: ElementHandles
  readonly handles: readonly ElementHandle[]
}

interface HandleDrag {
  readonly pointerId: number
  /** From the press to the handle, so that a press a little way off does not make the handle jump. */
  readonly grabOffset: Point
  readonly editing: ElementHandles
  readonly gesture: HandleGesture
  /** Where the drag last asked the handle to be; the handle's own point at first. */
  handlePoint: Point
  /** The scene graph as the drag last left it. Absent until the drag changes the project. */
  leftGraph?: SceneGraph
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
  // The session's project is one live object, so the gesture keeps a copy.
  const project = structuredClone(session.getProject())
  return {
    pointerId: event.pointerId,
    grabOffset: subtract(handle.point, pressed),
    handlePoint: handle.point,
    editing: target.editing,
    gesture: { project, ref: target.ref, handleId: handle.id },
  }
}

/** Whether the newest undo step is the one this drag made. */
function ownsNewestStep(session: EditorSession, drag: HandleDrag): boolean {
  return drag.leftGraph === session.getSceneGraph()
}

/** The command as a new undo step, whatever came before it. */
function asNewStep({ type, params, description }: Command): Command {
  return { type, params, description }
}

function sendMove(session: EditorSession, drag: HandleDrag, point: Point): void {
  if (distance(point, drag.handlePoint) <= LENGTH_TOLERANCE_MM) return
  drag.handlePoint = point
  const command = drag.editing.moveHandle(drag.gesture, point)
  if (command === undefined) return
  session.dispatch(ownsNewestStep(session, drag) ? command : asNewStep(command))
  drag.leftGraph = session.getSceneGraph()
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

/** The drag in progress, if any, and how to take it back, which Escape does too. */
function useDragInProgress(session: EditorSession) {
  const dragRef = useRef<HandleDrag | null>(null)

  function cancel(): void {
    if (dragRef.current && ownsNewestStep(session, dragRef.current)) session.undo()
    dragRef.current = null
  }
  useCancelOnEscape(dragRef, cancel)
  return { dragRef, cancel }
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

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): boolean {
    if (dragRef.current !== null && dragRef.current.pointerId !== event.pointerId) return true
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
    sendMove(session, drag, snap(point).point)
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
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, points }
}
